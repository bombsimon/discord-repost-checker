use chrono::{Datelike, NaiveDate};
use reqwest::{StatusCode, Url};
use serde::Serialize;
use serenity::model::id::UserId;
use std::collections::HashMap;
use std::fmt;
use std::sync::LazyLock;
use std::time::Duration;

const SCHEMA_VERSION: u32 = 1;

/// Has to cover both starting the service and rendering the video.
const TIMEOUT: Duration = Duration::from_secs(300);

static USER_MENTION_REGEX: LazyLock<regex::Regex> =
    LazyLock::new(|| regex::Regex::new(r"<@!?(\d+)>").expect("Invalid regex"));

/// Whose year to make a video about.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WrappedCommand {
    Own,
    User(UserId),
    Server,
}

impl WrappedCommand {
    /// Mentions are read from the text, since the ones Discord lists also include the author
    /// of the message being replied to.
    pub fn parse(content: &str, bot_id: UserId) -> Option<Self> {
        let content = content.trim_end();

        if content.ends_with("my wrapped") {
            return Some(Self::Own);
        }

        if !content.ends_with("wrapped") {
            return None;
        }

        let mentioned_user = USER_MENTION_REGEX
            .captures_iter(content)
            .filter_map(|captures| captures[1].parse().ok())
            .filter(|id: &u64| *id != 0)
            .map(UserId::new)
            .find(|user_id| *user_id != bot_id);

        Some(mentioned_user.map_or(Self::Server, Self::User))
    }
}

/// The year to summarize. In January people still want to see the year that just ended.
pub fn default_year(today: NaiveDate) -> i32 {
    if today.month() == 1 {
        today.year() - 1
    } else {
        today.year()
    }
}

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Link {
    pub url: String,
    pub user_id: String,
    pub posted_at: String,
}

/// All links in the order they were posted.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkHistory {
    pub links: Vec<Link>,
    pub ignored_hosts: Vec<String>,
    pub preserve_full_url_hosts: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub display_name: String,
    pub avatar_url: String,
}

/// Everything the service needs to calculate the stats and render the video.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedRequest {
    schema_version: u32,
    year: i32,
    user_id: Option<String>,
    profiles: HashMap<String, Profile>,
    #[serde(flatten)]
    history: LinkHistory,
}

impl WrappedRequest {
    /// Leave out `user_id` to summarize the whole server.
    pub fn new(
        year: i32,
        user_id: Option<String>,
        profiles: HashMap<String, Profile>,
        history: LinkHistory,
    ) -> Self {
        Self {
            schema_version: SCHEMA_VERSION,
            year,
            user_id,
            profiles,
            history,
        }
    }
}

#[derive(Debug)]
pub struct WrappedVideo {
    pub video: Vec<u8>,
    /// Text to post above the video.
    pub caption: String,
}

#[derive(Debug)]
pub enum WrappedError {
    NoLinks,
    Database(sqlx::Error),
    Request(reqwest::Error),
}

impl fmt::Display for WrappedError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoLinks => write!(formatter, "no links to summarize"),
            Self::Database(err) => write!(formatter, "failed to load links: {err}"),
            Self::Request(err) => write!(formatter, "request to service failed: {err:?}"),
        }
    }
}

impl std::error::Error for WrappedError {}

impl From<sqlx::Error> for WrappedError {
    fn from(err: sqlx::Error) -> Self {
        Self::Database(err)
    }
}

impl From<reqwest::Error> for WrappedError {
    fn from(err: reqwest::Error) -> Self {
        Self::Request(err)
    }
}

/// Client for the service that turns links into videos.
pub struct WrappedClient {
    http: reqwest::Client,
    render_url: Url,
    token: String,
}

impl WrappedClient {
    /// Create a client from the environment, or `None` if the service isn't configured.
    pub fn from_env() -> Option<Self> {
        let url = std::env::var("WRAPPED_URL").ok()?;
        let token = std::env::var("WRAPPED_TOKEN").ok()?;

        match Url::parse(&url) {
            Ok(url) => Some(Self::new(url, token)),
            Err(err) => {
                log::error!("WRAPPED_URL is not a valid URL: {err}");
                None
            }
        }
    }

    pub fn new(mut url: Url, token: String) -> Self {
        url.set_path("/render");

        Self {
            http: reqwest::Client::new(),
            render_url: url,
            token,
        }
    }

    /// Send the links and wait for the video.
    pub async fn create_video(
        &self,
        request: &WrappedRequest,
    ) -> Result<WrappedVideo, WrappedError> {
        let response = self
            .http
            .post(self.render_url.clone())
            .timeout(TIMEOUT)
            .bearer_auth(&self.token)
            .json(request)
            .send()
            .await?;

        // Cloud platforms have their own 404 pages, but those aren't JSON
        let is_json = response
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .is_some_and(|content_type| content_type == "application/json");
        if response.status() == StatusCode::NOT_FOUND && is_json {
            return Err(WrappedError::NoLinks);
        }

        let response = response.error_for_status()?;
        // The video is the important part, so a missing caption is fine
        let caption = response
            .headers()
            .get("X-Caption")
            .and_then(|caption| serde_json::from_slice(caption.as_bytes()).ok())
            .unwrap_or_default();
        let video = response.bytes().await?.to_vec();

        Ok(WrappedVideo { video, caption })
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    fn request(user_id: Option<&str>) -> WrappedRequest {
        let link = |user_id: &str, posted_at: &str| Link {
            url: "https://svt.se/a".to_string(),
            user_id: user_id.to_string(),
            posted_at: posted_at.to_string(),
        };
        let profile = Profile {
            display_name: "Åsa".to_string(),
            avatar_url: "https://cdn.discordapp.com/embed/avatars/0.png".to_string(),
        };

        WrappedRequest::new(
            2026,
            user_id.map(str::to_string),
            HashMap::from([("1".to_string(), profile)]),
            LinkHistory {
                links: vec![
                    link("1", "2026-01-01 10:00:00"),
                    link("2", "2026-01-02 10:00:00"),
                ],
                ignored_hosts: vec![],
                preserve_full_url_hosts: vec!["youtu.be".to_string()],
            },
        )
    }

    /// Answer a single request, and return what was received.
    async fn respond_once(response: &'static str) -> (Url, tokio::task::JoinHandle<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        let received = tokio::spawn(async move {
            let (mut stream, _) = listener.accept().await.unwrap();
            let mut received = String::new();

            // The JSON body is the last thing sent and ends with the outermost brace
            while !received.ends_with("]}") {
                let mut buffer = [0; 4096];
                let size = stream.read(&mut buffer).await.unwrap();
                received.push_str(std::str::from_utf8(&buffer[..size]).unwrap());
            }

            stream.write_all(response.as_bytes()).await.unwrap();

            received
        });

        (Url::parse(&url).unwrap(), received)
    }

    #[test]
    fn test_parse_command() {
        let parse = |content| WrappedCommand::parse(content, UserId::new(1));
        let user = Some(WrappedCommand::User(UserId::new(2)));

        assert_eq!(parse("<@1> my wrapped "), Some(WrappedCommand::Own));
        assert_eq!(parse("<@1> wrapped"), Some(WrappedCommand::Server));
        assert_eq!(parse("<@!1> wrapped"), Some(WrappedCommand::Server));
        assert_eq!(parse("<@1> <@2> wrapped"), user);
        assert_eq!(parse("<@!2> <@1> wrapped"), user);
        assert_eq!(parse("<@1> <@0> wrapped"), Some(WrappedCommand::Server));
        assert_eq!(parse("<@1> <@2> stats"), None);
    }

    #[test]
    fn test_default_year() {
        let year_for = |year, month| default_year(NaiveDate::from_ymd_opt(year, month, 1).unwrap());

        assert_eq!(year_for(2027, 1), 2026);
        assert_eq!(year_for(2027, 2), 2027);
        assert_eq!(year_for(2026, 12), 2026);
    }

    #[test]
    fn test_request_format() {
        let json = serde_json::to_value(request(None)).unwrap();

        assert_eq!(
            json,
            serde_json::json!({
                "schemaVersion": 1,
                "year": 2026,
                "userId": null,
                "profiles": {
                    "1": {
                        "displayName": "Åsa",
                        "avatarUrl": "https://cdn.discordapp.com/embed/avatars/0.png",
                    }
                },
                "links": [
                    { "url": "https://svt.se/a", "userId": "1", "postedAt": "2026-01-01 10:00:00" },
                    { "url": "https://svt.se/a", "userId": "2", "postedAt": "2026-01-02 10:00:00" },
                ],
                "ignoredHosts": [],
                "preserveFullUrlHosts": ["youtu.be"],
            })
        );
    }

    #[tokio::test]
    async fn test_create_video() {
        let (url, received) = respond_once(
            "HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\
             X-Caption: \"## <@1> 2026 - L\\u00e4nkmaskinen\"\r\n\
             \r\nvideo",
        )
        .await;
        let client = WrappedClient::new(url, "secret".to_string());
        let result = client.create_video(&request(Some("1"))).await.unwrap();

        assert_eq!(result.video, b"video");
        assert_eq!(result.caption, "## <@1> 2026 - Länkmaskinen");

        let received = received.await.unwrap();
        assert!(received.starts_with("POST /render "));
        assert!(received.contains("authorization: Bearer secret"));
    }

    #[tokio::test]
    async fn test_no_links_is_not_a_failure() {
        let (url, _) = respond_once(
            "HTTP/1.1 404 Not Found\r\nContent-Type: application/json\r\nContent-Length: 2\r\n\r\n{}",
        )
        .await;
        let client = WrappedClient::new(url, "secret".to_string());

        assert!(matches!(
            client.create_video(&request(None)).await,
            Err(WrappedError::NoLinks)
        ));
    }

    #[tokio::test]
    async fn test_failed_request() {
        let (url, _) = respond_once("HTTP/1.1 401 Unauthorized\r\nContent-Length: 0\r\n\r\n").await;
        let client = WrappedClient::new(url, "wrong".to_string());

        assert!(matches!(
            client.create_video(&request(None)).await,
            Err(WrappedError::Request(_))
        ));
    }

    /// Checks the contract against the real thing, using the same variables as the bot.
    #[tokio::test]
    #[ignore = "needs a running service"]
    async fn test_real_service() {
        let client = WrappedClient::from_env().expect("service must be configured");
        let result = client.create_video(&request(Some("1"))).await.unwrap();

        assert_eq!(&result.video[4..8], b"ftyp");
        assert!(result.caption.starts_with("## <@1> 2026 - "));
    }
}

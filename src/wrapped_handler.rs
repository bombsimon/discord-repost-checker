use crate::repost_checker::RepostChecker;
use crate::wrapped::{
    Profile, WrappedClient, WrappedCommand, WrappedError, WrappedRequest, WrappedVideo,
    default_year,
};

use serenity::builder::{CreateAllowedMentions, CreateAttachment, EditMessage};
use serenity::model::prelude::*;
use serenity::prelude::*;
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex, MutexGuard};

/// Answers the commands for getting a video about the year in links.
pub struct WrappedHandler {
    repost_checker: Arc<RepostChecker>,
    client: Option<WrappedClient>,
    users_waiting_for_video: Mutex<HashSet<UserId>>,
}

impl WrappedHandler {
    /// Without a client the commands only answer that they are disabled.
    pub fn new(repost_checker: Arc<RepostChecker>, client: Option<WrappedClient>) -> Self {
        Self {
            repost_checker,
            client,
            users_waiting_for_video: Mutex::default(),
        }
    }

    /// Reply right away since a video takes a while, and add the video to the reply when done.
    pub async fn handle(
        &self,
        ctx: &Context,
        message: &Message,
        guild_id: GuildId,
        command: WrappedCommand,
    ) -> Result<(), Box<serenity::Error>> {
        let Some(client) = &self.client else {
            message.reply(ctx, "Wrapped är inte påslaget").await?;
            return Ok(());
        };

        let user_id = message.author.id;
        if !self.lock_waiting_users().insert(user_id) {
            message
                .reply(ctx, "Lugn, jag jobbar redan på din förra video")
                .await?;
            return Ok(());
        }

        let result = self
            .reply_with_video(ctx, message, guild_id, command, client)
            .await;
        self.lock_waiting_users().remove(&user_id);

        result
    }

    fn lock_waiting_users(&self) -> MutexGuard<'_, HashSet<UserId>> {
        self.users_waiting_for_video
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    async fn reply_with_video(
        &self,
        ctx: &Context,
        message: &Message,
        guild_id: GuildId,
        command: WrappedCommand,
        client: &WrappedClient,
    ) -> Result<(), Box<serenity::Error>> {
        let mut reply = message.reply(ctx, "Renderar... 🎬").await?;

        let year = default_year(chrono::Local::now().date_naive());
        let edit = match self
            .create_wrapped(ctx, message, guild_id, command, client, year)
            .await
        {
            Ok(edit) => edit,
            Err(WrappedError::NoLinks) => EditMessage::new().content(format!(
                "Hittade inga länkar från {year}, så det blir ingen video"
            )),
            Err(err) => {
                log::error!("Failed to create wrapped video: {err}");
                EditMessage::new().content("Det gick inte att skapa videon, försök igen senare")
            }
        };

        if let Err(err) = reply.edit(ctx, edit).await {
            let failure = EditMessage::new().content("Det gick inte att ladda upp videon");
            reply.edit(ctx, failure).await?;

            return Err(err.into());
        }

        Ok(())
    }

    async fn create_wrapped(
        &self,
        ctx: &Context,
        message: &Message,
        guild_id: GuildId,
        command: WrappedCommand,
        client: &WrappedClient,
        year: i32,
    ) -> Result<EditMessage, WrappedError> {
        let history = self.repost_checker.link_history(guild_id).await?;
        let user_ids: HashSet<String> = history
            .links
            .iter()
            .map(|link| link.user_id.clone())
            .collect();
        let mut profiles = HashMap::new();

        for user_id in user_ids {
            if let Some(profile) = Self::find_profile(ctx, guild_id, &user_id).await {
                profiles.insert(user_id, profile);
            }
        }

        let user_id = match command {
            WrappedCommand::Own => Some(message.author.id.to_string()),
            WrappedCommand::User(user_id) => Some(user_id.to_string()),
            WrappedCommand::Server => None,
        };
        let WrappedVideo { video, caption } = client
            .create_video(&WrappedRequest::new(year, user_id, profiles, history))
            .await?;

        // Someone else might have asked for the video, so don't notify the mentioned user
        Ok(EditMessage::new()
            .content(caption)
            .allowed_mentions(CreateAllowedMentions::new())
            .new_attachment(CreateAttachment::bytes(
                video,
                format!("wrapped-{year}.mp4"),
            )))
    }

    /// Users who left the guild can still be looked up, but without their nickname.
    async fn find_profile(ctx: &Context, guild_id: GuildId, user_id: &str) -> Option<Profile> {
        let user_id = UserId::new(user_id.parse().ok().filter(|id| *id != 0)?);

        if let Ok(member) = guild_id.member(ctx, user_id).await {
            return Some(Profile {
                display_name: member.display_name().to_string(),
                avatar_url: member.face(),
            });
        }

        let user = user_id.to_user(ctx).await.ok()?;

        Some(Profile {
            display_name: user.display_name().to_string(),
            avatar_url: user.face(),
        })
    }
}

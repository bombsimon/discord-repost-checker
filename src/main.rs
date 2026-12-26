mod discord_handler;
mod repost_checker;
mod wrapped;
mod wrapped_handler;

use discord_handler::Handler;
use repost_checker::RepostChecker;
use serenity::prelude::*;
use std::sync::Arc;
use wrapped::WrappedClient;

#[tokio::main]
async fn main() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("discord_repost"))
        .init();

    let token =
        std::env::var("DISCORD_TOKEN").expect("DISCORD_TOKEN environment variable must be set");
    let intents = GatewayIntents::non_privileged() | GatewayIntents::MESSAGE_CONTENT;
    let repost_checker = Arc::new(
        RepostChecker::new()
            .await
            .expect("Failed to initialize database"),
    );
    let wrapped_client = WrappedClient::from_env();
    if wrapped_client.is_none() {
        log::info!("WRAPPED_URL and WRAPPED_TOKEN are not set, wrapped videos are disabled");
    }

    let mut client = Client::builder(token, intents)
        .event_handler(Handler::new(repost_checker, wrapped_client))
        .await
        .expect("Error creating client");

    log::info!("Starting bot...");

    // start listening for events by starting a single shard
    if let Err(err) = client.start().await {
        log::error!("An error occurred while running the client: {:?}", err);
    }
}

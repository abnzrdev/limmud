use serde::{Deserialize, Serialize};
use std::time::Duration;

#[derive(Deserialize, Serialize)]
pub struct ChatMessage {
    role: String,
    content: String,
}

fn local_url(server: &str) -> Result<reqwest::Url, String> {
    let mut url = reqwest::Url::parse(server).map_err(|_| "Invalid local server URL")?;
    if url.scheme() != "http"
        || !matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"))
        || !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
        || url.path() != "/"
    {
        return Err("Use a local HTTP server URL without a path or credentials".into());
    }
    if url.host_str() == Some("localhost") {
        url.set_host(Some("127.0.0.1"))
            .map_err(|_| "Invalid local host")?;
    }
    url.set_path("/api/chat");
    Ok(url)
}

#[tauri::command]
pub async fn assistant_chat(
    server: String,
    model: String,
    messages: Vec<ChatMessage>,
) -> Result<String, String> {
    let url = local_url(&server)?;
    if model.trim().is_empty()
        || model.len() > 128
        || messages.is_empty()
        || messages.len() > 40
        || messages.iter().any(|m| {
            !matches!(m.role.as_str(), "user" | "assistant")
                || m.content.trim().is_empty()
                || m.content.len() > 64000
        })
    {
        return Err("Invalid model or conversation length".into());
    }
    let client = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;
    let mut response = client
        .post(url)
        .json(&serde_json::json!({ "model": model.trim(), "messages": messages, "stream": false }))
        .send()
        .await
        .map_err(|e| {
            format!("Cannot reach the local model. Start Ollama and check its address: {e}")
        })?;
    let status = response.status();
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        if body.len() + chunk.len() > 2 * 1024 * 1024 {
            return Err("Local model reply is too large".into());
        }
        body.extend_from_slice(&chunk);
    }
    let value: serde_json::Value =
        serde_json::from_slice(&body).map_err(|_| "Local server returned invalid JSON")?;
    if !status.is_success() {
        return Err(value["error"]
            .as_str()
            .unwrap_or("Local server request failed")
            .into());
    }
    value["message"]["content"]
        .as_str()
        .filter(|text| !text.trim().is_empty())
        .map(str::to_owned)
        .ok_or_else(|| "Local server returned an empty reply".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn restricts_chat_to_loopback() {
        assert_eq!(
            local_url("http://localhost:11434").unwrap().as_str(),
            "http://127.0.0.1:11434/api/chat"
        );
        assert!(local_url("http://[::1]:11434").is_ok());
        for server in [
            "https://example.com",
            "http://user@localhost:11434",
            "http://127.0.0.1/path",
            "http://localhost?redirect=other",
        ] {
            assert!(local_url(server).is_err());
        }
    }
}

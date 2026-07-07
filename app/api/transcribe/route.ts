import { GoogleAuth } from "google-auth-library";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const maxDuration = 30;

const SCOPE = "api/transcribe";
const MAX_AUDIO_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Build a GoogleAuth instance using the same credential pattern as the rest
 * of the app (GOOGLE_APPLICATION_CREDENTIALS_JSON on Vercel, or
 * GOOGLE_APPLICATION_CREDENTIALS file path locally).
 */
function getGoogleAuth(): GoogleAuth {
  const credentialsJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  if (credentialsJson) {
    try {
      const credentials = JSON.parse(credentialsJson);
      return new GoogleAuth({
        credentials,
        scopes: ["https://www.googleapis.com/auth/cloud-platform"],
      });
    } catch {
      throw new Error(
        "GOOGLE_APPLICATION_CREDENTIALS_JSON is set but is not valid JSON."
      );
    }
  }

  // Falls back to GOOGLE_APPLICATION_CREDENTIALS env var (file path) or
  // Application Default Credentials in GCP environments.
  return new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
}

export async function POST(req: Request) {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return Response.json(
      { error: "Invalid request. Expected multipart/form-data." },
      { status: 400 }
    );
  }

  const audioFile = formData.get("audio");
  if (!audioFile || !(audioFile instanceof Blob)) {
    return Response.json(
      { error: "Missing 'audio' field in form data." },
      { status: 400 }
    );
  }

  if (audioFile.size > MAX_AUDIO_BYTES) {
    return Response.json(
      { error: "Audio file exceeds 5 MB limit." },
      { status: 400 }
    );
  }

  // Get the language code from the form data, default to "en-US"
  const languageCode = (formData.get("language") as string) || "en-US";

  // Validate language code format
  const validLanguageCodes = ["en-US", "si-LK", "ta-IN"];
  if (!validLanguageCodes.includes(languageCode)) {
    return Response.json(
      { error: "Invalid language code." },
      { status: 400 }
    );
  }

  try {
    const auth = getGoogleAuth();
    const client = await auth.getClient();
    const tokenResponse = await client.getAccessToken();
    const accessToken =
      typeof tokenResponse === "string"
        ? tokenResponse
        : tokenResponse?.token;

    if (!accessToken) {
      logger.error(SCOPE, "Failed to obtain GCP access token");
      return Response.json(
        { error: "Transcription service unavailable." },
        { status: 500 }
      );
    }

    const arrayBuffer = await audioFile.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString("base64");

    // Build alternative language codes based on the selected language
    const alternativeLanguageCodes = validLanguageCodes.filter(
      (code) => code !== languageCode
    );

    const speechResponse = await fetch(
      "https://speech.googleapis.com/v1/speech:recognize",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          config: {
            encoding: "WEBM_OPUS",
            sampleRateHertz: 48000,
            languageCode: languageCode,
            alternativeLanguageCodes: alternativeLanguageCodes,
            enableAutomaticPunctuation: true,
          },
          audio: {
            content: base64Audio,
          },
        }),
      }
    );

    if (!speechResponse.ok) {
      const errorBody = await speechResponse.text();
      logger.error(SCOPE, "Google Speech-to-Text API error", {
        status: speechResponse.status,
        body: errorBody,
      });
      return Response.json(
        { error: "Transcription failed." },
        { status: 500 }
      );
    }

    const result = (await speechResponse.json()) as {
      results?: Array<{
        alternatives?: Array<{ transcript?: string }>;
      }>;
    };

    const transcript =
      result.results?.[0]?.alternatives?.[0]?.transcript ?? "";

    return Response.json({ text: transcript });
  } catch (err) {
    logger.error(SCOPE, "Transcription request failed", { error: err });
    return Response.json(
      { error: "Transcription service error." },
      { status: 500 }
    );
  }
}

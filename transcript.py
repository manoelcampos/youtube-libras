"""Gets the timed Portuguese text of a YouTube video: captions first, speech-to-text otherwise."""
import os
import re
import tempfile

from youtube_transcript_api import NoTranscriptFound, TranscriptsDisabled, YouTubeTranscriptApi

VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}")
PORTUGUESE = ("pt-BR", "pt")
WHISPER_MODEL = os.environ.get("WHISPER_MODEL", "small")


class UnsupportedVideo(Exception):
    """The message is shown to the user."""


def is_video_id(value):
    return bool(VIDEO_ID.fullmatch(value))


def to_segment(start, end, text):
    return {"start": round(start, 2), "end": round(end, 2), "text": text.strip()}


def pick_captions(transcripts):
    """Portuguese captions, or any caption YouTube can translate into Portuguese."""
    try:
        return transcripts.find_transcript(PORTUGUESE)
    except NoTranscriptFound:
        for transcript in transcripts:
            if transcript.is_translatable:
                return transcript.translate("pt")
    raise UnsupportedVideo("O vídeo só tem legendas em outro idioma, sem tradução para português.")


def fetch_captions(video_id):
    snippets = pick_captions(YouTubeTranscriptApi().list(video_id)).fetch()
    return [to_segment(s.start, s.start + s.duration, s.text) for s in snippets]


def download_audio(video_id, folder):
    from yt_dlp import YoutubeDL

    options = {"format": "bestaudio/best", "outtmpl": f"{folder}/audio.%(ext)s", "quiet": True}
    with YoutubeDL(options) as downloader:
        info = downloader.extract_info(f"https://www.youtube.com/watch?v={video_id}")
        return downloader.prepare_filename(info)


def speech_to_text(audio_path):
    # faster-whisper decodes the audio with the FFmpeg libraries bundled in PyAV.
    from faster_whisper import WhisperModel

    segments, info = WhisperModel(WHISPER_MODEL, compute_type="int8").transcribe(audio_path, vad_filter=True)
    if info.language != "pt":
        raise UnsupportedVideo(f"O áudio está em '{info.language}'. O VLibras só traduz português.")
    return [to_segment(s.start, s.end, s.text) for s in segments]


def transcribe_audio(video_id):
    with tempfile.TemporaryDirectory() as folder:
        return speech_to_text(download_audio(video_id, folder))


def get_transcript(video_id):
    try:
        return {"source": "legendas do YouTube", "segments": fetch_captions(video_id)}
    except (TranscriptsDisabled, NoTranscriptFound):
        return {"source": "reconhecimento de fala", "segments": transcribe_audio(video_id)}

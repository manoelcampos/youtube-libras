import unittest
from unittest.mock import patch

from youtube_transcript_api import TranscriptsDisabled

import transcript
from server import transcript_response


class TranscriptTest(unittest.TestCase):
    def test_rejects_invalid_id(self):
        self.assertEqual(transcript_response("http://evil")[0], 400)

    def test_falls_back_to_speech_to_text(self):
        with patch.object(transcript, "fetch_captions", side_effect=TranscriptsDisabled("x")), \
                patch.object(transcript, "transcribe_audio", return_value=[]):
            self.assertEqual(transcript.get_transcript("x")["source"], "reconhecimento de fala")


if __name__ == "__main__":
    unittest.main()

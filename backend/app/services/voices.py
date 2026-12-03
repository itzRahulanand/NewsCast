from pydantic import BaseModel


class Voice(BaseModel):
    id: str
    name: str
    gender: str
    language: str
    locale: str


VOICES = [
    Voice(id="en-IN-NeerjaNeural", name="Neerja", gender="female", language="English (India)", locale="en-IN"),
    Voice(id="en-IN-PrabhatNeural", name="Prabhat", gender="male", language="English (India)", locale="en-IN"),
    Voice(id="en-US-AriaNeural", name="Aria", gender="female", language="English (US)", locale="en-US"),
    Voice(id="en-US-AndrewNeural", name="Andrew", gender="male", language="English (US)", locale="en-US"),
    Voice(id="en-GB-SoniaNeural", name="Sonia", gender="female", language="English (UK)", locale="en-GB"),
    Voice(id="en-GB-RyanNeural", name="Ryan", gender="male", language="English (UK)", locale="en-GB"),
    Voice(id="hi-IN-SwaraNeural", name="Swara", gender="female", language="Hindi", locale="hi-IN"),
    Voice(id="hi-IN-MadhurNeural", name="Madhur", gender="male", language="Hindi", locale="hi-IN"),
    Voice(id="ta-IN-PallaviNeural", name="Pallavi", gender="female", language="Tamil", locale="ta-IN"),
    Voice(id="ta-IN-ValluvarNeural", name="Valluvar", gender="male", language="Tamil", locale="ta-IN"),
    Voice(id="ml-IN-SobhanaNeural", name="Sobhana", gender="female", language="Malayalam", locale="ml-IN"),
    Voice(id="ml-IN-MidhunNeural", name="Midhun", gender="male", language="Malayalam", locale="ml-IN"),
]  # fmt: skip

VOICE_IDS = {voice.id for voice in VOICES}
DEFAULT_VOICE = "en-IN-NeerjaNeural"

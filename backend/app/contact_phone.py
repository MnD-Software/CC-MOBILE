"""Customer contact numbers. No inference of ownership or delivery country."""
import re
from typing import Annotated

from pydantic import AfterValidator


def contact_phone(value: str) -> str:
    number = re.sub(r"[\s().-]", "", value)
    if number.startswith("00"):
        number = "+" + number[2:]
    if not re.fullmatch(r"(?:\+[1-9][0-9]{6,14}|(?:254|0)[17][0-9]{8})", number):
        raise ValueError("Enter a phone number with its country code, or a local Kenyan mobile number.")
    return number


ContactPhone = Annotated[str, AfterValidator(contact_phone)]

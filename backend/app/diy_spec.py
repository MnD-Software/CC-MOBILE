"""DIY design spec: how the kitchen builds a purchased inventory cake.

Kept free of router and database imports so checkout can validate it too.
Mirrors src/features/studio/diy-spec.ts so the studio, 3D and kitchen agree.
"""
import math
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

HEX = r'^#[0-9a-fA-F]{6}$'
# Share of the purchased weight in each tier, bottom to top. Mirrors
# src/features/studio/diy-spec.ts so the studio, 3D and kitchen agree.
TIER_SPLIT = {1: (1.0,), 2: (0.65, 0.35), 3: (0.5, 0.32, 0.18)}
TIER_MIN_KG = {1: 0.0, 2: 2.0, 3: 3.0}
BORDERS = {'soft': ('rosettes', 'shells', 'clean'), 'hard': ('pearls', 'ribbon', 'clean')}
# Iced sponge, calibrated so a 1 kg single cake is about 20 cm across.
DENSITY = 0.3745


def _half_up(value, places=0):
    scale = 10 ** places
    return math.floor(value * scale + 0.5) / scale


def tier_height_cm(total_kg, tiers):
    if tiers == 1:
        return min(13.0, max(7.5, 8.5 + 1.6 * math.log2(max(total_kg, 0.25))))
    return min(12.0, max(9.0, 9 + 0.8 * math.log2(max(total_kg / 2, 0.25))))


def tier_plan(total_kg, tiers, shape):
    """Approximate weight and size of each tier, bottom first."""
    height = tier_height_cm(total_kg, tiers)
    plan = []
    for share in TIER_SPLIT[tiers]:
        kg = total_kg * share
        diameter = 2 * math.sqrt(kg * 1000 / (DENSITY * math.pi * height))
        # A square of equal area has sides sqrt(pi)/2 of the round diameter.
        width = diameter * math.sqrt(math.pi) / 2 if shape == 'square' else diameter
        plan.append({'kg': _half_up(kg, 1), 'width_cm': int(_half_up(width)), 'height_cm': _half_up(height * 2) / 2})
    return plan


class TierSpec(BaseModel):
    model_config = ConfigDict(extra='forbid')
    colour: str = Field(pattern=HEX)


class DiySpec(BaseModel):
    """How the kitchen builds the purchased cake. Bottom tier first."""
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)
    shape: Literal['round', 'square'] = 'round'
    icing: Literal['soft', 'hard'] = 'soft'
    border: Literal['rosettes', 'shells', 'pearls', 'ribbon', 'clean'] = 'rosettes'
    tiers: list[TierSpec] = Field(min_length=1, max_length=3)
    accent: str = Field(default='#FFFFFF', pattern=HEX)
    topper_text: str = Field(default='', max_length=24)
    number: str = Field(default='', pattern=r'^\d{0,3}$')
    # Products from the same order that go on the cake (candles, toppers...).
    extras: list[int] = Field(default_factory=list, max_length=13)

    @model_validator(mode='after')
    def border_suits_icing(self):
        if self.border not in BORDERS[self.icing]:
            raise ValueError('Choose a border that suits the selected icing.')
        return self


def check_spec(spec, total_kg):
    """Weight rules shared by the quote and checkout."""
    tiers = len(spec.tiers)
    if total_kg is None or total_kg < TIER_MIN_KG[tiers]:
        raise HTTPException(422, f'{tiers} tiers need a cake of at least {TIER_MIN_KG[tiers]:g} kg. Choose a larger size or fewer tiers.')
    return tier_plan(total_kg, tiers, spec.shape)

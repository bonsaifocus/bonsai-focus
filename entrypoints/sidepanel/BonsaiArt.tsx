import React from 'react';

interface BonsaiArtProps {
  totalFocusedMinutes: number;
  isRunning: boolean;
  wilted: boolean;
  species: 'pine' | 'sakura' | 'maple';
  pot: 'terracotta' | 'celadon' | 'obsidian';
  accent: 'none' | 'lantern' | 'cat';
}

const SPECIES_COLORS = {
  pine: { primary: '#5E9B6E', secondary: '#7DC08E', highlight: '#A3D9B1' },
  sakura: { primary: '#D97B93', secondary: '#F2A2B8', highlight: '#FFD1DC' },
  maple: { primary: '#C85A32', secondary: '#E57A44', highlight: '#F4A261' },
};

const WILTED_COLORS = {
  primary: '#8C7A53',
  secondary: '#A69368',
  highlight: '#BFB088',
};

const POT_COLORS = {
  terracotta: { body: '#B56547', rim: '#CC7858', shadow: '#8A4930' },
  celadon: { body: '#5C8A82', rim: '#73A69D', shadow: '#426660' },
  obsidian: { body: '#343A3A', rim: '#4A5252', shadow: '#202424' },
};

export const BonsaiArt: React.FC<BonsaiArtProps> = ({
  totalFocusedMinutes,
  isRunning,
  wilted,
  species,
  pot,
  accent,
}) => {
  const foliage = wilted ? WILTED_COLORS : SPECIES_COLORS[species];
  const potStyle = POT_COLORS[pot];

  // Growth stage: 1 = Seedling, 2 = Young, 3 = Shaped, 4 = Ancient
  const stage =
    totalFocusedMinutes < 60
      ? 1
      : totalFocusedMinutes < 240
      ? 2
      : totalFocusedMinutes < 600
      ? 3
      : 4;

  return (
    <div className="relative w-56 h-56 flex items-center justify-center">
      {/* Ambient Aura */}
      <div
        className={`absolute inset-2 rounded-full transition-all duration-1000 ${
          isRunning
            ? 'bg-[#6B9E78]/15 shadow-[0_0_40px_rgba(107,158,120,0.25)]'
            : 'bg-[#222822]'
        } border border-[#323B32]`}
      />

      <svg
        viewBox="0 0 220 220"
        className={`w-52 h-52 relative z-10 overflow-visible ${
          isRunning ? 'animate-[pulse_4s_ease-in-out_infinite]' : ''
        }`}
      >
        {/* Wooden Display Stand */}
        <rect x="45" y="184" width="130" height="7" rx="3" fill="#4A3728" />
        <rect x="58" y="191" width="12" height="6" rx="1" fill="#36271C" />
        <rect x="150" y="191" width="12" height="6" rx="1" fill="#36271C" />

        {/* Optional Garden Accent: Stone Lantern */}
        {accent === 'lantern' && (
          <g transform="translate(154, 146)">
            <rect x="6" y="30" width="14" height="8" rx="1" fill="#7D8582" />
            <rect x="9" y="16" width="8" height="14" fill="#959E9B" />
            <rect x="5" y="10" width="16" height="6" rx="1" fill="#7D8582" />
            <circle cx="13" cy="13" r="2" fill="#FFD166" />
            <polygon points="13,2 2,10 24,10" fill="#68706D" />
          </g>
        )}

        {/* Optional Garden Accent: Sleeping Cat */}
        {accent === 'cat' && (
          <g transform="translate(152, 166)">
            <ellipse cx="14" cy="12" rx="12" ry="7" fill="#E8DFD5" />
            <circle cx="7" cy="9" r="5" fill="#E8DFD5" />
            <polygon points="3,5 5,1 7,5" fill="#D4C5B4" />
            <polygon points="7,5 9,1 11,5" fill="#D4C5B4" />
            <path
              d="M22,14 Q28,12 26,17"
              stroke="#D4C5B4"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Ceramic Pot */}
        <path
          d="M66,154 L154,154 L146,182 C145,184 143,184 140,184 L80,184 C77,184 75,184 74,182 Z"
          fill={potStyle.body}
        />
        <rect x="62" y="148" width="96" height="7" rx="3" fill={potStyle.rim} />
        {/* Soil Mound */}
        <ellipse cx="110" cy="148" rx="40" ry="5" fill="#3D2E24" />
        {/* Moss Carpet (Stage 2+) */}
        {stage >= 2 && (
          <ellipse cx="110" cy="147" rx="36" ry="4" fill="#4D7C59" />
        )}

        {/* STAGE 1: Seedling */}
        {stage === 1 && (
          <g>
            <path
              d="M110,148 Q108,132 111,118"
              stroke="#6E5038"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            <ellipse
              cx="102"
              cy="122"
              rx="9"
              ry="5"
              transform="rotate(-25 102 122)"
              fill={foliage.primary}
            />
            <ellipse
              cx="119"
              cy="118"
              rx="10"
              ry="5"
              transform="rotate(20 119 118)"
              fill={foliage.secondary}
            />
            <ellipse cx="111" cy="110" rx="7" ry="9" fill={foliage.highlight} />
          </g>
        )}

        {/* STAGE 2+: Curved Bonsai Trunk */}
        {stage >= 2 && (
          <g>
            <path
              d="M110,148 C108,130 92,124 96,106 C99,92 118,88 114,70"
              stroke="#5C4028"
              strokeWidth={stage === 2 ? 7 : stage === 3 ? 10 : 12}
              strokeLinecap="round"
              fill="none"
            />
            {/* Left Branch */}
            <path
              d="M96,112 C82,108 74,102 68,96"
              stroke="#5C4028"
              strokeWidth={stage === 2 ? 4 : 6}
              strokeLinecap="round"
              fill="none"
            />
            {/* Right Branch (Stage 3+) */}
            {stage >= 3 && (
              <path
                d="M108,92 C124,88 134,84 144,78"
                stroke="#5C4028"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              />
            )}
          </g>
        )}

        {/* STAGE 2 Foliage Pads */}
        {stage === 2 && (
          <g>
            <ellipse cx="68" cy="92" rx="22" ry="11" fill={foliage.primary} />
            <ellipse cx="68" cy="89" rx="16" ry="7" fill={foliage.secondary} />
            <ellipse cx="114" cy="66" rx="28" ry="14" fill={foliage.primary} />
            <ellipse cx="114" cy="62" rx="20" ry="9" fill={foliage.highlight} />
          </g>
        )}

        {/* STAGE 3 & 4 Full Lush Canopy Pads */}
        {stage >= 3 && (
          <g>
            {/* Left Pad */}
            <ellipse cx="64" cy="92" rx="26" ry="12" fill={foliage.primary} />
            <ellipse cx="64" cy="88" rx="19" ry="8" fill={foliage.secondary} />

            {/* Right Pad */}
            <ellipse cx="148" cy="76" rx="26" ry="12" fill={foliage.primary} />
            <ellipse cx="148" cy="72" rx="19" ry="8" fill={foliage.secondary} />

            {/* Crown Pad */}
            <ellipse cx="112" cy="58" rx="36" ry="16" fill={foliage.primary} />
            <ellipse cx="112" cy="53" rx="27" ry="11" fill={foliage.secondary} />
            <ellipse cx="112" cy="49" rx="18" ry="6" fill={foliage.highlight} />
          </g>
        )}

        {/* STAGE 4 Ancient Blossoms / Dew Accents */}
        {stage === 4 && !wilted && (
          <g>
            <circle cx="56" cy="88" r="2.5" fill="#FFF3B0" />
            <circle cx="72" cy="90" r="2" fill="#FFF3B0" />
            <circle cx="104" cy="50" r="2.5" fill="#FFF3B0" />
            <circle cx="122" cy="52" r="2.5" fill="#FFF3B0" />
            <circle cx="145" cy="72" r="2.5" fill="#FFF3B0" />
          </g>
        )}

        {/* Active Focus Floating Dew Motes */}
        {isRunning && !wilted && (
          <g className="animate-bounce">
            <circle cx="52" cy="60" r="2" fill="#7FC8F8" opacity="0.8" />
            <circle cx="164" cy="52" r="2.5" fill="#A3C9A8" opacity="0.8" />
            <circle cx="138" cy="34" r="1.8" fill="#7FC8F8" opacity="0.7" />
          </g>
        )}
      </svg>
    </div>
  );
};

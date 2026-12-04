/**
 * Link icons for profile links (§6.1), by platform: one source for the editor
 * (React) and the public profile (Astro), both drawing these as elements. The shapes are
 * lucide v0.428 icons (ISC licence), extracted from lucide-react; platforms
 * lucide has no mark for use a near glyph.
 */
export type IconNode = [tag: string, attrs: Record<string, string>][];

export const SOCIAL_ICONS: Record<string, IconNode> = {
  "instagram": [
    [
      "rect",
      {
        "width": "20",
        "height": "20",
        "x": "2",
        "y": "2",
        "rx": "5",
        "ry": "5"
      }
    ],
    [
      "path",
      {
        "d": "M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"
      }
    ],
    [
      "line",
      {
        "x1": "17.5",
        "x2": "17.51",
        "y1": "6.5",
        "y2": "6.5"
      }
    ]
  ],
  "linkedin": [
    [
      "path",
      {
        "d": "M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"
      }
    ],
    [
      "rect",
      {
        "width": "4",
        "height": "12",
        "x": "2",
        "y": "9"
      }
    ],
    [
      "circle",
      {
        "cx": "4",
        "cy": "4",
        "r": "2"
      }
    ]
  ],
  "facebook": [
    [
      "path",
      {
        "d": "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"
      }
    ]
  ],
  "x": [
    [
      "path",
      {
        "d": "M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"
      }
    ]
  ],
  "youtube": [
    [
      "path",
      {
        "d": "M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"
      }
    ],
    [
      "path",
      {
        "d": "m10 15 5-3-5-3z"
      }
    ]
  ],
  "whatsapp": [
    [
      "path",
      {
        "d": "M7.9 20A9 9 0 1 0 4 16.1L2 22Z"
      }
    ]
  ],
  "threads": [
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "4"
      }
    ],
    [
      "path",
      {
        "d": "M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"
      }
    ]
  ],
  "tiktok": [
    [
      "circle",
      {
        "cx": "8",
        "cy": "18",
        "r": "4"
      }
    ],
    [
      "path",
      {
        "d": "M12 18V2l7 4"
      }
    ]
  ],
  "substack": [
    [
      "path",
      {
        "d": "M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"
      }
    ],
    [
      "path",
      {
        "d": "M18 14h-8"
      }
    ],
    [
      "path",
      {
        "d": "M15 18h-5"
      }
    ],
    [
      "path",
      {
        "d": "M10 6h8v4h-8V6Z"
      }
    ]
  ],
  "medium": [
    [
      "path",
      {
        "d": "M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"
      }
    ],
    [
      "path",
      {
        "d": "M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"
      }
    ]
  ],
  "website": [
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "10"
      }
    ],
    [
      "path",
      {
        "d": "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"
      }
    ],
    [
      "path",
      {
        "d": "M2 12h20"
      }
    ]
  ]
};

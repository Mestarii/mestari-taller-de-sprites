const LUMA = {
  "manifest": {
    "format": "mestari-sprite-package/v1",
    "anchor": {
      "x": 0.5,
      "y": 0.96
    },
    "canvas": {
      "width": 512,
      "height": 512,
      "format": "webp-or-png"
    },
    "clips": {
      "idle": {
        "file": "standing.webp",
        "fps": 1,
        "loop": true
      },
      "run": {
        "file": "run.webp",
        "fps": 1,
        "loop": true
      },
      "tired": {
        "file": "tired.webp",
        "fps": 1,
        "loop": true
      },
      "hurt": {
        "file": "hurt.webp",
        "fps": 1,
        "loop": false
      },
      "down": {
        "file": "down.webp",
        "fps": 1,
        "loop": true
      },
      "recover": {
        "file": "recover.webp",
        "fps": 1,
        "loop": false
      },
      "condition": {
        "file": "condition.webp",
        "fps": 1,
        "loop": true
      },
      "spell_focus": {
        "file": "spell.webp",
        "fps": 1,
        "loop": false,
        "duration": 700
      },
      "spell_healing": {
        "file": "spell.webp",
        "fps": 1,
        "loop": false,
        "duration": 700
      },
      "spell_projectile": {
        "file": "spell.webp",
        "fps": 1,
        "loop": false,
        "duration": 700
      },
      "spell_protection": {
        "file": "spell.webp",
        "fps": 1,
        "loop": false,
        "duration": 700
      },
      "spell_cone": {
        "file": "spell.webp",
        "fps": 1,
        "loop": false,
        "duration": 700
      },
      "spell_summon": {
        "file": "spell.webp",
        "fps": 1,
        "loop": false,
        "duration": 700
      }
    },
    "motion": {
      "cell": 320,
      "columns": 4,
      "sheets": {
        "n": "n.webp",
        "ne": "ne.webp",
        "e": "e.webp",
        "se": "se.webp",
        "s": "s.webp",
        "sw": "sw.webp",
        "w": "w.webp",
        "nw": "nw.webp"
      },
      "walk": [
        0,
        1,
        2,
        3,
        4,
        5,
        6,
        7
      ],
      "idle": 16,
      "gestures": [],
      "postures": {
        "sheets": {
          "senses": "status-senses.webp",
          "control": "status-control.webp",
          "ground": "status-ground.webp",
          "vital": "status-vital.webp",
          "mind": "status-mind.webp",
          "tactics": "status-tactics.webp",
          "stone": "stone.webp",
          "shock": "shock.webp",
          "live-s": "idle-live-s.webp",
          "live-n": "idle-live-n.webp"
        }
      },
      "directionalCell": 256,
      "directionalColumns": 7,
      "walkCycleMs": 488,
      "special": {
        "crouchWalk": [
          8,
          9,
          10,
          11,
          12,
          13,
          14,
          15
        ],
        "crouchIdle": 20,
        "crouchCycleMs": 660,
        "layouts": {
          "stone": {
            "columns": 3,
            "cell": 320
          },
          "shock": {
            "columns": 4,
            "cell": 320
          },
          "melee": {
            "cell": 256,
            "columns": 4
          },
          "ranged": {
            "cell": 256,
            "columns": 4
          },
          "magic1": {
            "cell": 256,
            "columns": 4
          },
          "magic2": {
            "cell": 256,
            "columns": 4
          },
          "neutral-focus": {
            "cell": 512,
            "columns": 1
          },
          "live-s": {
            "columns": 8,
            "cell": 256
          },
          "live-n": {
            "columns": 8,
            "cell": 256
          },
          "dodge": {
            "cell": 256,
            "columns": 4
          },
          "health": {
            "columns": 6,
            "cell": 256
          },
          "wound-s": {
            "columns": 8,
            "cell": 256
          },
          "wound-n": {
            "columns": 8,
            "cell": 256
          }
        }
      },
      "combat": {
        "sheets": {
          "melee": "combat-melee.webp",
          "ranged": "combat-ranged.webp",
          "magic1": "combat-magic1.webp",
          "magic2": "combat-magic2.webp",
          "neutral-focus": "spell.webp",
          "dodge": "combat-dodge.webp"
        },
        "clips": {
          "unarmed": {
            "sheet": "melee",
            "frames": [
              0,
              1,
              2,
              3
            ],
            "frameMs": 102
          },
          "swing": {
            "sheet": "melee",
            "frames": [
              4,
              5,
              6,
              7
            ],
            "frameMs": 102
          },
          "thrust": {
            "sheet": "melee",
            "frames": [
              8,
              9,
              10,
              11
            ],
            "frameMs": 102
          },
          "draw": {
            "sheet": "ranged",
            "frames": [
              0,
              1,
              2,
              3
            ],
            "frameMs": 102
          },
          "aim": {
            "sheet": "ranged",
            "frames": [
              4,
              5,
              6,
              7
            ],
            "frameMs": 102
          },
          "throw": {
            "sheet": "ranged",
            "frames": [
              8,
              9,
              10,
              11
            ],
            "frameMs": 102
          },
          "abj": {
            "sheet": "magic1",
            "frames": [
              0,
              1,
              2,
              3
            ],
            "frameMs": 150
          },
          "con": {
            "sheet": "magic1",
            "frames": [
              4,
              5,
              6,
              7
            ],
            "frameMs": 150
          },
          "div": {
            "sheet": "magic1",
            "frames": [
              8,
              9,
              10,
              11
            ],
            "frameMs": 150
          },
          "enc": {
            "sheet": "magic1",
            "frames": [
              12,
              13,
              14,
              15
            ],
            "frameMs": 150
          },
          "evo": {
            "sheet": "magic2",
            "frames": [
              0,
              1,
              2,
              3
            ],
            "frameMs": 150
          },
          "ill": {
            "sheet": "magic2",
            "frames": [
              4,
              5,
              6,
              7
            ],
            "frameMs": 150
          },
          "nec": {
            "sheet": "magic2",
            "frames": [
              8,
              9,
              10,
              11
            ],
            "frameMs": 150
          },
          "trs": {
            "sheet": "magic2",
            "frames": [
              12,
              13,
              14,
              15
            ],
            "frameMs": 150
          },
          "focus": {
            "sheet": "neutral-focus",
            "frames": [
              0,
              0,
              0,
              0
            ],
            "frameMs": 140
          },
          "dodgeGuard": {
            "sheet": "dodge",
            "frames": [
              0,
              1,
              2,
              3,
              0
            ],
            "frameMs": 106
          },
          "dodgeJump": {
            "sheet": "dodge",
            "frames": [
              4,
              5,
              6,
              7,
              4
            ],
            "frameMs": 115
          },
          "dodgeSlip": {
            "sheet": "dodge",
            "frames": [
              8,
              9,
              10,
              11,
              8
            ],
            "frameMs": 99
          }
        }
      },
      "neutralIdle": {
        "levels": 16,
        "orientations": {
          "s": "live-s",
          "n": "live-n"
        }
      },
      "health": {
        "sheets": {
          "health": "health.webp",
          "wound-s": "wound-s.webp",
          "wound-n": "wound-n.webp"
        },
        "sheet": "health",
        "hits": [
          [
            [
              16,
              65
            ],
            [
              0,
              155
            ],
            [
              16,
              95
            ]
          ],
          [
            [
              17,
              65
            ],
            [
              1,
              155
            ],
            [
              17,
              95
            ]
          ],
          [
            [
              18,
              65
            ],
            [
              2,
              155
            ],
            [
              18,
              95
            ]
          ]
        ],
        "woundedIdle": [
          [
            3,
            360
          ],
          [
            24,
            200
          ],
          [
            33,
            200
          ],
          [
            34,
            200
          ],
          [
            19,
            460
          ],
          [
            34,
            250
          ],
          [
            33,
            250
          ],
          [
            24,
            250
          ],
          [
            3,
            330
          ]
        ],
        "idleMs": 2500,
        "gestures": [
          [
            [
              3,
              90
            ],
            [
              20,
              180
            ],
            [
              4,
              650
            ],
            [
              20,
              235
            ],
            [
              3,
              155
            ]
          ],
          [
            [
              3,
              90
            ],
            [
              21,
              180
            ],
            [
              5,
              740
            ],
            [
              21,
              235
            ],
            [
              3,
              155
            ]
          ],
          [
            [
              3,
              90
            ],
            [
              22,
              180
            ],
            [
              6,
              830
            ],
            [
              22,
              235
            ],
            [
              3,
              155
            ]
          ],
          [
            [
              3,
              90
            ],
            [
              23,
              180
            ],
            [
              7,
              920
            ],
            [
              23,
              235
            ],
            [
              3,
              155
            ]
          ]
        ],
        "waitMs": [
          4000,
          12000
        ],
        "fall": [
          [
            8,
            105
          ],
          [
            9,
            110
          ],
          [
            10,
            120
          ],
          [
            11,
            160
          ]
        ],
        "supine": [
          [
            11,
            770
          ],
          [
            13,
            105
          ],
          [
            11,
            275
          ],
          [
            12,
            1280
          ],
          [
            13,
            90
          ],
          [
            11,
            1080
          ]
        ],
        "breathMs": 3600,
        "rise": [
          [
            11,
            180
          ],
          [
            14,
            270
          ],
          [
            15,
            320
          ],
          [
            8,
            145
          ]
        ],
        "mirrorOffset": 17,
        "wounds": {
          "orientations": {
            "s": "wound-s",
            "n": "wound-n"
          },
          "gestureMs": [
            1540,
            1700,
            1850,
            2010
          ],
          "transition": {
            "frames": [
              46,
              47
            ],
            "frameMs": 65
          }
        }
      }
    }
  },
  "dimensions": {
    "combat-dodge.webp": [
      1024,
      768
    ],
    "combat-magic1.webp": [
      1024,
      1024
    ],
    "combat-magic2.webp": [
      1024,
      1024
    ],
    "combat-melee.webp": [
      1024,
      768
    ],
    "combat-ranged.webp": [
      1024,
      768
    ],
    "condition.webp": [
      512,
      512
    ],
    "down.webp": [
      512,
      512
    ],
    "e.webp": [
      1792,
      768
    ],
    "hurt.webp": [
      512,
      512
    ],
    "idle-live-n.webp": [
      2048,
      2048
    ],
    "idle-live-s.webp": [
      2048,
      2048
    ],
    "n.webp": [
      1792,
      768
    ],
    "ne.webp": [
      1792,
      768
    ],
    "nw.webp": [
      1792,
      768
    ],
    "recover.webp": [
      512,
      512
    ],
    "run.webp": [
      512,
      512
    ],
    "s.webp": [
      1792,
      768
    ],
    "se.webp": [
      1792,
      768
    ],
    "shock.webp": [
      1280,
      640
    ],
    "spell.webp": [
      512,
      512
    ],
    "standing.webp": [
      512,
      512
    ],
    "status-control.webp": [
      960,
      960
    ],
    "status-ground.webp": [
      960,
      960
    ],
    "status-mind.webp": [
      960,
      960
    ],
    "status-senses.webp": [
      960,
      960
    ],
    "status-tactics.webp": [
      960,
      960
    ],
    "status-vital.webp": [
      960,
      960
    ],
    "stone.webp": [
      960,
      320
    ],
    "sw.webp": [
      1792,
      768
    ],
    "tired.webp": [
      512,
      512
    ],
    "w.webp": [
      1792,
      768
    ],
    "health.webp": [
      1536,
      1536
    ],
    "wound-s.webp": [
      2048,
      1536
    ],
    "wound-n.webp": [
      2048,
      1536
    ]
  },
  "statusRows": {
    "status-ground.webp": {
      "0": [
        "prone"
      ],
      "1": [
        "dead",
        "dead-outline",
        "unconscious",
        "stable"
      ],
      "2": [
        "sleeping"
      ]
    },
    "status-control.webp": {
      "0": [
        "grappled"
      ],
      "1": [
        "restrained"
      ],
      "2": [
        "petrified",
        "paralyzed"
      ]
    },
    "status-tactics.webp": {
      "0": [
        "cover-total",
        "cover-three-quarters",
        "cover-half",
        "dodging",
        "hiding",
        "invisible",
        "burrowing",
        "no-opportunity-attacks"
      ],
      "1": [
        "falling",
        "flying",
        "hovering",
        "ethereal"
      ],
      "2": [
        "suffocation",
        "silenced"
      ]
    },
    "status-mind.webp": {
      "0": [
        "charmed"
      ],
      "1": [
        "stunned",
        "incapacitated",
        "no-reactions"
      ],
      "2": [
        "concentrating",
        "antimagic",
        "marked",
        "transformed"
      ]
    },
    "status-senses.webp": {
      "0": [
        "blinded"
      ],
      "1": [
        "deafened"
      ],
      "2": [
        "frightened",
        "surprised"
      ]
    },
    "status-vital.webp": {
      "0": [
        "poisoned",
        "diseased",
        "cursed"
      ],
      "1": [
        "exhaustion",
        "exhaustion-1",
        "exhaustion-2",
        "exhaustion-3",
        "exhaustion-4",
        "exhaustion-5",
        "exhaustion-6",
        "dehydration",
        "malnutrition",
        "heavily-encumbered",
        "exceeding-carrying-capacity",
        "encumbered"
      ],
      "2": [
        "burning",
        "bleeding",
        "bloodied"
      ]
    }
  }
};

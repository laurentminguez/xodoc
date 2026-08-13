// GENERATED FILE — do not edit by hand.
// Source of truth: schemas/1.0/*.schema.json (regenerate with `npm run gen:schemas`).

export const aiSchema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.xodoc.org/1.0/ai.schema.json",
  "title": "XODOC ai.json",
  "description": "The AI layer: machine-readable self-description so any LLM or agent can act on the document instantly — no OCR, no chunking guesswork, no schema discovery. Everything here is ADVISORY metadata, never the source of truth; content.json and fields.json remain authoritative and this layer can always be regenerated from them. Unknown properties MUST be preserved.",
  "type": "object",
  "properties": {
    "summary": {
      "type": "object",
      "properties": {
        "short": {
          "type": "string"
        },
        "long": {
          "type": "string"
        },
        "generatedBy": {
          "type": "string",
          "description": "Model or system that produced the summary."
        },
        "at": {
          "type": "string",
          "format": "date-time"
        }
      }
    },
    "classification": {
      "type": "object",
      "properties": {
        "docType": {
          "type": "string",
          "description": "Dotted taxonomy, e.g. 'real_estate.purchase_agreement'."
        },
        "jurisdiction": {
          "type": "string",
          "description": "e.g. 'US-FL'."
        },
        "confidence": {
          "type": "number",
          "minimum": 0,
          "maximum": 1
        }
      }
    },
    "entities": {
      "type": "array",
      "description": "Extracted parties, dates, amounts, obligations — each linked to a block id for provenance.",
      "items": {
        "type": "object",
        "required": [
          "type",
          "value"
        ],
        "properties": {
          "type": {
            "type": "string",
            "description": "e.g. party, property, deadline, amount, obligation."
          },
          "value": {
            "type": "string"
          },
          "role": {
            "type": "string"
          },
          "blockRef": {
            "type": "string",
            "description": "id of the block this entity was extracted from."
          },
          "confidence": {
            "type": "number",
            "minimum": 0,
            "maximum": 1
          }
        }
      }
    },
    "promptHints": {
      "type": "object",
      "description": "The document tells the AI how to help with it — the signature XODOC idea.",
      "properties": {
        "fillGuidance": {
          "type": "string"
        },
        "riskFlags": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      }
    },
    "embeddings": {
      "type": "object",
      "properties": {
        "model": {
          "type": "string"
        },
        "ref": {
          "type": "string",
          "description": "Container path, e.g. 'assets/embeddings.bin'."
        },
        "granularity": {
          "type": "string",
          "enum": [
            "document",
            "section",
            "block"
          ]
        },
        "dimensions": {
          "type": "integer",
          "minimum": 1
        }
      }
    },
    "conversationLog": {
      "type": "array",
      "description": "Optional record of AI interactions with this document.",
      "items": {
        "type": "object",
        "properties": {
          "at": {
            "type": "string",
            "format": "date-time"
          },
          "actor": {
            "type": "string"
          },
          "action": {
            "type": "string"
          },
          "note": {
            "type": "string"
          }
        }
      }
    }
  }
} as const;

export const auditSchema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.xodoc.org/1.0/audit.schema.json",
  "title": "XODOC audit.json",
  "description": "Provenance and signing events as an append-only, hash-chained log inside the container. Each event includes the SHA-256 of the document state at that moment (docHash) and the hash of the previous event (prevHash), so any tampering after signature is detectable by any reader. For legal execution the exported PDF (with certificate page generated from this file) is the court-friendly artifact; the .xodoc remains the living master record. Unknown properties MUST be preserved.",
  "type": "object",
  "required": [
    "chain"
  ],
  "properties": {
    "chain": {
      "type": "array",
      "items": {
        "type": "object",
        "required": [
          "seq",
          "event",
          "at",
          "docHash"
        ],
        "properties": {
          "seq": {
            "type": "integer",
            "minimum": 1,
            "description": "1-based, strictly increasing by 1."
          },
          "event": {
            "type": "string",
            "description": "Well-known events: created, sent, viewed, filled, signed, declined, voided, completed, reconciled. Producers MAY append namespaced custom events (e.g. 'x-xosign.resent')."
          },
          "at": {
            "type": "string",
            "format": "date-time"
          },
          "actor": {
            "type": "string",
            "description": "Email or system identity that caused the event."
          },
          "role": {
            "type": "string",
            "description": "Role id from fields.json, for signing events."
          },
          "field": {
            "type": "string",
            "description": "Field id, for filled/signed events."
          },
          "to": {
            "description": "Recipient(s), for sent events.",
            "oneOf": [
              {
                "type": "string"
              },
              {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            ]
          },
          "channel": {
            "type": "string",
            "description": "Delivery channel for sent events, e.g. email, sms."
          },
          "method": {
            "type": "string",
            "description": "Signature capture method: drawn, typed, uploaded."
          },
          "ip": {
            "type": "string"
          },
          "userAgent": {
            "type": "string"
          },
          "reason": {
            "type": "string",
            "description": "For declined/voided events."
          },
          "valueHash": {
            "type": "string",
            "pattern": "^[a-f0-9]{64}$",
            "description": "Hash of a filled value when the raw value is sensitive."
          },
          "docHash": {
            "type": "string",
            "pattern": "^[a-f0-9]{64}$",
            "description": "SHA-256 of the canonical document state (content.json + fields.json) at event time."
          },
          "prevHash": {
            "type": "string",
            "pattern": "^[a-f0-9]{64}$",
            "description": "SHA-256 of the previous chain entry's canonical JSON. Required for every event after the first."
          }
        }
      }
    },
    "certificates": {
      "type": "array",
      "description": "Optional PKI / eIDAS-style attachments.",
      "items": {
        "type": "object",
        "properties": {
          "type": {
            "type": "string"
          },
          "ref": {
            "type": "string",
            "description": "Container path into assets/."
          },
          "issuer": {
            "type": "string"
          }
        }
      }
    }
  }
} as const;

export const contentSchema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.xodoc.org/1.0/content.schema.json",
  "title": "XODOC content.json",
  "description": "The structured document tree. The body is a flat-to-nested tree of typed blocks; every block has a stable id enabling anchored comments, field placement, and partial updates. Text lives in clean runs so export to Markdown is a trivial tree walk. Unknown properties MUST be preserved (forward compatibility).",
  "type": "object",
  "required": [
    "blocks"
  ],
  "properties": {
    "blocks": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/block"
      }
    }
  },
  "$defs": {
    "run": {
      "description": "An inline element: a styled text run, or an inline field anchor binding a fields.json field into the flow.",
      "type": "object",
      "oneOf": [
        {
          "required": [
            "text"
          ],
          "properties": {
            "text": {
              "type": "string"
            },
            "bold": {
              "type": "boolean"
            },
            "italic": {
              "type": "boolean"
            },
            "underline": {
              "type": "boolean"
            },
            "strike": {
              "type": "boolean"
            },
            "code": {
              "type": "boolean"
            },
            "color": {
              "type": "string",
              "description": "CSS color, e.g. '#1F3557'."
            },
            "href": {
              "type": "string",
              "description": "Makes the run a hyperlink."
            }
          }
        },
        {
          "required": [
            "type",
            "field"
          ],
          "properties": {
            "type": {
              "const": "fieldAnchor"
            },
            "field": {
              "type": "string",
              "description": "id of a field defined in fields.json."
            }
          }
        }
      ]
    },
    "tableCell": {
      "type": "object",
      "properties": {
        "runs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/run"
          }
        },
        "blocks": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/block"
          }
        },
        "colspan": {
          "type": "integer",
          "minimum": 1
        },
        "rowspan": {
          "type": "integer",
          "minimum": 1
        },
        "align": {
          "type": "string",
          "enum": [
            "left",
            "center",
            "right"
          ]
        }
      }
    },
    "block": {
      "type": "object",
      "required": [
        "id",
        "type"
      ],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1,
          "description": "Stable block id, unique within the document."
        },
        "type": {
          "type": "string",
          "description": "v1 core types: heading, paragraph, list, table, image, divider, pagebreak, section, clause, fieldAnchor, embed. Readers MUST preserve (and MAY skip rendering) unknown types.",
          "enum": [
            "heading",
            "paragraph",
            "list",
            "table",
            "image",
            "divider",
            "pagebreak",
            "section",
            "clause",
            "fieldAnchor",
            "embed"
          ]
        },
        "runs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/run"
          }
        },
        "children": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/block"
          },
          "description": "Nested blocks (sections, list items' sub-lists, clause bodies)."
        }
      },
      "allOf": [
        {
          "if": {
            "properties": {
              "type": {
                "const": "heading"
              }
            }
          },
          "then": {
            "required": [
              "level"
            ],
            "properties": {
              "level": {
                "type": "integer",
                "minimum": 1,
                "maximum": 6
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "list"
              }
            }
          },
          "then": {
            "required": [
              "style",
              "items"
            ],
            "properties": {
              "style": {
                "type": "string",
                "enum": [
                  "bullet",
                  "number",
                  "check"
                ]
              },
              "items": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "runs": {
                      "type": "array",
                      "items": {
                        "$ref": "#/$defs/run"
                      }
                    },
                    "checked": {
                      "type": "boolean",
                      "description": "Checklist variant only."
                    },
                    "children": {
                      "type": "array",
                      "items": {
                        "$ref": "#/$defs/block"
                      }
                    }
                  }
                }
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "table"
              }
            }
          },
          "then": {
            "required": [
              "rows"
            ],
            "properties": {
              "rows": {
                "type": "array",
                "items": {
                  "type": "object",
                  "required": [
                    "cells"
                  ],
                  "properties": {
                    "cells": {
                      "type": "array",
                      "items": {
                        "$ref": "#/$defs/tableCell"
                      }
                    }
                  }
                }
              },
              "headerRows": {
                "type": "integer",
                "minimum": 0
              },
              "columnWidths": {
                "type": "array",
                "items": {
                  "type": "number"
                },
                "description": "Relative or point widths; renderer-interpreted."
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "image"
              }
            }
          },
          "then": {
            "required": [
              "src"
            ],
            "properties": {
              "src": {
                "type": "string",
                "description": "Container path into assets/."
              },
              "alt": {
                "type": "string"
              },
              "width": {
                "type": "number"
              },
              "height": {
                "type": "number"
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "section"
              }
            }
          },
          "then": {
            "properties": {
              "title": {
                "type": "string"
              },
              "numbering": {
                "type": "object",
                "properties": {
                  "scope": {
                    "type": "string",
                    "description": "Numbering scope id; child clauses number within it."
                  },
                  "start": {
                    "type": "integer"
                  }
                }
              },
              "repeatable": {
                "type": "boolean",
                "description": "Region may be instantiated multiple times at fill time."
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "clause"
              }
            }
          },
          "then": {
            "properties": {
              "number": {
                "type": "string",
                "description": "Display number, e.g. '3.1'."
              },
              "title": {
                "type": "string"
              },
              "refs": {
                "type": "array",
                "items": {
                  "type": "string"
                },
                "description": "Block ids of cross-referenced clauses."
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "fieldAnchor"
              }
            }
          },
          "then": {
            "required": [
              "field"
            ],
            "properties": {
              "field": {
                "type": "string",
                "description": "id of a field defined in fields.json."
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "embed"
              }
            }
          },
          "then": {
            "properties": {
              "href": {
                "type": "string",
                "description": "External URL."
              },
              "src": {
                "type": "string",
                "description": "Container path into assets/."
              },
              "title": {
                "type": "string"
              }
            }
          }
        }
      ]
    }
  }
} as const;

export const fieldsSchema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.xodoc.org/1.0/fields.schema.json",
  "title": "XODOC fields.json",
  "description": "The interactive field layer — XODOC's AcroForm equivalent, but declarative, JSON-native, and wired for conditional logic. Fields bind to abstract roles; applications bind roles to actual people per envelope, so the file stays reusable as a template. Unknown properties MUST be preserved; producer-specific attributes belong in an extension namespace such as 'x-xosign'.",
  "type": "object",
  "required": [
    "fields"
  ],
  "properties": {
    "fields": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/field"
      }
    },
    "roles": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/role"
      }
    },
    "rules": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/rule"
      }
    }
  },
  "$defs": {
    "field": {
      "type": "object",
      "required": [
        "id",
        "type"
      ],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1
        },
        "type": {
          "type": "string",
          "enum": [
            "text",
            "textarea",
            "number",
            "currency",
            "date",
            "time",
            "email",
            "phone",
            "checkbox",
            "radioGroup",
            "dropdown",
            "multiSelect",
            "signature",
            "initials",
            "dateSigned",
            "attachment",
            "computed"
          ]
        },
        "label": {
          "type": "string"
        },
        "description": {
          "type": "string"
        },
        "required": {
          "type": "boolean",
          "default": false
        },
        "role": {
          "type": "string",
          "description": "id of a role in roles[]; who fills/signs this field."
        },
        "options": {
          "type": "array",
          "items": {
            "oneOf": [
              {
                "type": "string"
              },
              {
                "type": "object",
                "required": [
                  "value"
                ],
                "properties": {
                  "value": {
                    "type": "string"
                  },
                  "label": {
                    "type": "string"
                  }
                }
              }
            ]
          },
          "description": "For radioGroup, dropdown, multiSelect."
        },
        "validation": {
          "type": "object",
          "properties": {
            "minLength": {
              "type": "integer",
              "minimum": 0
            },
            "maxLength": {
              "type": "integer",
              "minimum": 0
            },
            "min": {
              "type": "number"
            },
            "max": {
              "type": "number"
            },
            "pattern": {
              "type": "string",
              "description": "ECMAScript regular expression."
            },
            "message": {
              "type": "string",
              "description": "Human message shown on validation failure."
            }
          }
        },
        "visibleWhen": {
          "$ref": "#/$defs/condition"
        },
        "requiredWhen": {
          "$ref": "#/$defs/condition"
        },
        "placement": {
          "type": "object",
          "description": "Where the field renders. 'inline' fields appear at their fieldAnchor in content.json; 'overlay' fields are positioned absolutely over a page of the wrapped original (the e-signature model).",
          "required": [
            "mode"
          ],
          "properties": {
            "mode": {
              "type": "string",
              "enum": [
                "inline",
                "overlay"
              ]
            },
            "page": {
              "type": "integer",
              "minimum": 1,
              "description": "1-based page number (overlay mode)."
            },
            "x": {
              "type": "number",
              "description": "PDF points (72/inch), origin top-left, y increases downward."
            },
            "y": {
              "type": "number"
            },
            "w": {
              "type": "number"
            },
            "h": {
              "type": "number"
            }
          }
        },
        "formula": {
          "type": "string",
          "description": "For computed fields: expression over other field ids, evaluated at render/fill time."
        },
        "currency": {
          "type": "string",
          "description": "ISO 4217 code for currency fields, e.g. 'USD'."
        },
        "default": {},
        "value": {
          "description": "Filled value. Written back at completion; absent on templates."
        },
        "valueHash": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$",
          "description": "Optional SHA-256 of the value for sensitive fields whose raw value is withheld from audit payloads."
        }
      }
    },
    "role": {
      "type": "object",
      "required": [
        "id"
      ],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1,
          "description": "Stable role key — the role, never the person."
        },
        "label": {
          "type": "string"
        },
        "order": {
          "type": "integer",
          "minimum": 1,
          "description": "Signing order; equal values sign in parallel."
        },
        "permissions": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "view",
              "fill",
              "sign",
              "approve"
            ]
          }
        }
      }
    },
    "condition": {
      "type": "object",
      "required": [
        "field"
      ],
      "properties": {
        "field": {
          "type": "string"
        },
        "equals": {},
        "notEquals": {},
        "in": {
          "type": "array"
        },
        "notIn": {
          "type": "array"
        },
        "greaterThan": {
          "type": "number"
        },
        "lessThan": {
          "type": "number"
        },
        "isEmpty": {
          "type": "boolean"
        },
        "isChecked": {
          "type": "boolean"
        }
      }
    },
    "rule": {
      "type": "object",
      "required": [
        "when",
        "then"
      ],
      "properties": {
        "when": {
          "$ref": "#/$defs/condition"
        },
        "then": {
          "type": "object",
          "properties": {
            "show": {
              "type": "array",
              "items": {
                "type": "string"
              },
              "description": "Field ids or block ids to show."
            },
            "hide": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "require": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "setValue": {
              "type": "object",
              "additionalProperties": true,
              "description": "Map of field id to value to set."
            }
          }
        }
      }
    }
  }
} as const;

export const manifestSchema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.xodoc.org/1.0/manifest.schema.json",
  "title": "XODOC manifest.json",
  "description": "Required container manifest: format version, document identity, document class, file inventory with SHA-256 hashes. The manifest is how any reader verifies integrity before trusting content. Unknown properties MUST be preserved by readers and writers (forward compatibility).",
  "type": "object",
  "required": [
    "xodoc",
    "id",
    "class",
    "created",
    "files"
  ],
  "properties": {
    "xodoc": {
      "type": "string",
      "pattern": "^1\\.[0-9]+$",
      "description": "XODOC format version this container conforms to."
    },
    "id": {
      "type": "string",
      "pattern": "^xod_[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$",
      "description": "Globally unique document id: 'xod_' + ULID."
    },
    "class": {
      "type": "string",
      "enum": [
        "native",
        "wrapped"
      ],
      "description": "Document class. 'wrapped' preserves an original (e.g. PDF) in fidelity/ as the render source; 'native' is born structured."
    },
    "title": {
      "type": "string"
    },
    "created": {
      "type": "string",
      "format": "date-time"
    },
    "modified": {
      "type": "string",
      "format": "date-time"
    },
    "generator": {
      "type": "string",
      "description": "Producing application and version, e.g. 'XOsign/2.4' or '@xodoc/core/0.1.0'."
    },
    "language": {
      "type": "string",
      "description": "BCP 47 language tag, e.g. 'en-US'."
    },
    "files": {
      "type": "array",
      "description": "Inventory of every member file in the container except the manifest itself.",
      "items": {
        "type": "object",
        "required": [
          "path",
          "sha256"
        ],
        "properties": {
          "path": {
            "type": "string",
            "minLength": 1,
            "description": "Container-relative path, forward slashes, no leading slash."
          },
          "sha256": {
            "type": "string",
            "pattern": "^[a-f0-9]{64}$",
            "description": "Lowercase hex SHA-256 of the member file's bytes."
          },
          "media": {
            "type": "string",
            "description": "Optional MIME type of the member."
          }
        }
      }
    },
    "fidelity": {
      "type": "object",
      "description": "Wrapped-class metadata about the preserved original.",
      "properties": {
        "original": {
          "type": "string",
          "description": "Container path of the preserved original, e.g. 'fidelity/original.pdf'."
        },
        "pageCount": {
          "type": "integer",
          "minimum": 1
        }
      }
    },
    "renderHash": {
      "type": "string",
      "pattern": "^[a-f0-9]{64}$",
      "description": "Carrier integrity rule (spec §9.3): SHA-256 of the visible render generated alongside this container, so any reader can detect a visible layer modified outside the system."
    },
    "extensions": {
      "type": "array",
      "description": "Forward-compatibility namespace list. Producers declare extension namespaces they wrote (e.g. 'x-xosign').",
      "items": {
        "type": "string"
      }
    }
  }
} as const;

export const renderSchema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.xodoc.org/1.0/render.schema.json",
  "title": "XODOC render.json",
  "description": "Rendering hints that keep visual output consistent across targets without polluting the content model. A theme defines typography, colors, spacing, and page geometry; the same content renders to A4 or Letter PDF, responsive HTML, or DOCX styles from one theme. Themes are swappable. Unknown properties MUST be preserved.",
  "type": "object",
  "properties": {
    "theme": {
      "type": "object",
      "properties": {
        "fonts": {
          "type": "object",
          "properties": {
            "body": {
              "type": "string"
            },
            "heading": {
              "type": "string"
            },
            "mono": {
              "type": "string"
            }
          }
        },
        "colors": {
          "type": "object",
          "properties": {
            "primary": {
              "type": "string"
            },
            "accent": {
              "type": "string"
            },
            "text": {
              "type": "string"
            },
            "background": {
              "type": "string"
            }
          },
          "additionalProperties": {
            "type": "string"
          }
        },
        "page": {
          "type": "object",
          "properties": {
            "size": {
              "oneOf": [
                {
                  "type": "string",
                  "enum": [
                    "LETTER",
                    "LEGAL",
                    "A4",
                    "A5"
                  ]
                },
                {
                  "type": "object",
                  "required": [
                    "width",
                    "height"
                  ],
                  "properties": {
                    "width": {
                      "type": "number",
                      "description": "PDF points (72/inch)."
                    },
                    "height": {
                      "type": "number"
                    }
                  }
                }
              ]
            },
            "margins": {
              "type": "array",
              "items": {
                "type": "number"
              },
              "minItems": 4,
              "maxItems": 4,
              "description": "[top, right, bottom, left] in PDF points."
            }
          }
        },
        "spacing": {
          "type": "object",
          "properties": {
            "paragraph": {
              "type": "number"
            },
            "lineHeight": {
              "type": "number"
            }
          }
        },
        "brand": {
          "type": "object",
          "properties": {
            "logo": {
              "type": "string",
              "description": "Container path into assets/."
            },
            "letterhead": {
              "type": "boolean"
            }
          }
        }
      }
    },
    "overrides": {
      "type": "array",
      "description": "Per-block presentation overrides, e.g. { \"blockRef\": \"b1\", \"align\": \"center\" }.",
      "items": {
        "type": "object",
        "required": [
          "blockRef"
        ],
        "properties": {
          "blockRef": {
            "type": "string"
          },
          "align": {
            "type": "string",
            "enum": [
              "left",
              "center",
              "right",
              "justify"
            ]
          },
          "keepWithNext": {
            "type": "boolean"
          },
          "pageBreakBefore": {
            "type": "boolean"
          }
        }
      }
    }
  }
} as const;

export const allSchemas = {
  ai: aiSchema,
  audit: auditSchema,
  content: contentSchema,
  fields: fieldsSchema,
  manifest: manifestSchema,
  render: renderSchema,
} as const;

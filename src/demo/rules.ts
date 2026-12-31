/**
 * The rules the demo's Adminium plays, as `manifest.json` declares them.
 * Written by `npm run demo-rules`; do not edit by hand.
 */
// prettier-ignore
export const MANIFEST_RULES = {
  "stamps": {
    "settings": {
      "set_up_at": {
        "set": "now",
        "on": "create"
      },
      "reviews_public_since": {
        "set": "now",
        "on": {
          "column": "reviews_public",
          "values": [
            true
          ]
        }
      }
    },
    "slot_pauses": {
      "paused_by": {
        "set": "user-name",
        "on": [
          "create",
          {
            "column": "active",
            "values": [
              true
            ]
          }
        ]
      },
      "paused_at": {
        "set": "now",
        "on": [
          "create",
          {
            "column": "active",
            "values": [
              true
            ]
          }
        ]
      }
    },
    "customers": {
      "created_at": {
        "set": "now",
        "on": "create"
      }
    },
    "customer_addresses": {
      "created_at": {
        "set": "now",
        "on": "create"
      }
    },
    "orders": {
      "over_on": {
        "set": "today",
        "on": {
          "column": "status",
          "values": [
            "ready",
            "picked_up",
            "delivered",
            "cancelled",
            "not_collected"
          ]
        }
      },
      "deliver_on": {
        "set": "today",
        "on": {
          "column": "status",
          "values": [
            "ready"
          ]
        }
      },
      "channel": {
        "set": {
          "byOrigin": {
            "public": "online",
            "staff": "phone"
          }
        },
        "on": "create",
        "strict": true
      },
      "elsewhere_then": {
        "set": {
          "copy": "elsewhere"
        },
        "on": {
          "column": "status",
          "values": [
            "picked_up",
            "delivered"
          ]
        },
        "clearOnBack": true
      },
      "asked_then": {
        "set": {
          "copy": "to_pay"
        },
        "on": {
          "column": "status",
          "values": [
            "picked_up",
            "delivered"
          ]
        },
        "clearOnBack": true
      },
      "door_told": {
        "set": {
          "copy": "door_amount"
        },
        "on": {
          "columns": [
            "status",
            "door_asked"
          ]
        }
      },
      "hold_until": {
        "set": {
          "moment": {
            "column": "pickup_at",
            "plus": {
              "days": 1
            }
          }
        },
        "on": "create"
      },
      "placed_at": {
        "set": "now",
        "on": "create"
      },
      "confirmed_at": {
        "set": "now",
        "on": {
          "column": "status",
          "values": [
            "confirmed"
          ]
        },
        "clearOnBack": true
      },
      "confirmed_by": {
        "set": "user-name",
        "on": {
          "column": "status",
          "values": [
            "confirmed"
          ]
        },
        "clearOnBack": true
      },
      "preparing_at": {
        "set": "now",
        "on": {
          "column": "status",
          "values": [
            "preparing"
          ]
        },
        "clearOnBack": true
      },
      "ready_at": {
        "set": "now",
        "on": {
          "column": "status",
          "values": [
            "ready"
          ]
        },
        "clearOnBack": true
      },
      "ready_by": {
        "set": "user-name",
        "on": {
          "column": "status",
          "values": [
            "ready"
          ]
        },
        "clearOnBack": true
      },
      "on_way_at": {
        "set": "now",
        "on": {
          "column": "status",
          "values": [
            "on_way"
          ]
        },
        "clearOnBack": true
      },
      "picked_up_at": {
        "set": "now",
        "on": {
          "column": "status",
          "values": [
            "picked_up",
            "delivered"
          ]
        },
        "clearOnBack": true
      },
      "picked_up_by": {
        "set": "user-name",
        "on": {
          "column": "status",
          "values": [
            "picked_up",
            "delivered"
          ]
        },
        "clearOnBack": true
      },
      "cancelled_at": {
        "set": "now",
        "on": {
          "column": "status",
          "values": [
            "cancelled"
          ]
        }
      },
      "cancelled_by": {
        "set": {
          "byOrigin": {
            "public": "customer",
            "staff": "user-name"
          }
        },
        "on": {
          "column": "status",
          "values": [
            "cancelled"
          ]
        }
      },
      "not_collected_at": {
        "set": "now",
        "on": {
          "column": "status",
          "values": [
            "not_collected"
          ]
        }
      },
      "link_expires": {
        "set": {
          "moment": {
            "column": "pickup_at",
            "plus": {
              "days": 30
            }
          }
        },
        "on": {
          "columns": [
            "pickup_at"
          ]
        }
      },
      "review_ask_from": {
        "set": "now",
        "on": "create",
        "strict": true
      }
    },
    "payments": {
      "made_at": {
        "set": "now",
        "on": "create"
      },
      "made_by": {
        "set": {
          "byOrigin": {
            "public": "customer",
            "staff": "user-name"
          }
        },
        "on": "create"
      }
    },
    "payment_refunds": {
      "made_at": {
        "set": "now",
        "on": "create"
      },
      "made_by": {
        "set": "user-name",
        "on": "create"
      },
      "refund_done_at": {
        "set": "now",
        "on": {
          "column": "refund_state",
          "values": [
            "done"
          ]
        }
      }
    },
    "enquiries": {
      "handled_by": {
        "set": "user-name",
        "on": {
          "column": "status",
          "values": [
            "called",
            "booked",
            "declined"
          ]
        }
      },
      "created_at": {
        "set": "now",
        "on": "create"
      }
    },
    "messages": {
      "created_at": {
        "set": "now",
        "on": "create"
      }
    }
  },
  "enums": {
    "settings": {
      "skin": [
        "kitchen",
        "soft",
        "poster",
        "board"
      ],
      "heading_face": [
        "manrope",
        "system",
        "serif",
        "rounded",
        "nunito",
        "pacifico",
        "bricolage",
        "dm-sans",
        "oswald",
        "work-sans"
      ],
      "text_face": [
        "manrope",
        "system",
        "serif",
        "rounded",
        "nunito",
        "pacifico",
        "bricolage",
        "dm-sans",
        "oswald",
        "work-sans"
      ],
      "shape": [
        "square",
        "soft",
        "round"
      ],
      "tax_mode": [
        "included",
        "added"
      ],
      "reviews_publish": [
        "check",
        "hold",
        "open"
      ]
    },
    "points_rules": {
      "points_by": [
        "money",
        "order"
      ]
    },
    "menu_categories": {},
    "menu_items": {},
    "modifier_groups": {
      "kind": [
        "radio",
        "check"
      ]
    },
    "modifiers": {},
    "hours": {
      "weekday": [
        "mon",
        "tue",
        "wed",
        "thu",
        "fri",
        "sat",
        "sun"
      ]
    },
    "closures": {},
    "slot_pauses": {},
    "delivery_areas": {},
    "customers": {},
    "customer_addresses": {},
    "orders": {
      "status": [
        "paying",
        "placed",
        "confirmed",
        "preparing",
        "ready",
        "on_way",
        "picked_up",
        "delivered",
        "cancelled",
        "not_collected"
      ],
      "way": [
        "pickup",
        "delivery"
      ],
      "delivery_state": [
        "waiting",
        "planned",
        "on_way",
        "in_doubt",
        "delivered",
        "failed",
        "withdrawn",
        "cancelled"
      ],
      "channel": [
        "online",
        "phone"
      ],
      "paid_method": [
        "cash",
        "card",
        "gift_card",
        "mixed",
        "online"
      ],
      "rest_paid_by": [
        "cash",
        "card"
      ],
      "cancel_code": [
        "ran_out",
        "too_busy",
        "customer_asked",
        "closed",
        "other",
        "self",
        "unpaid"
      ]
    },
    "order_items": {},
    "order_item_modifiers": {},
    "order_codes": {},
    "payments": {
      "method": [
        "gift_card",
        "online"
      ]
    },
    "payment_refunds": {
      "method": [
        "online",
        "cash",
        "card"
      ],
      "refund_state": [
        "asked",
        "pending",
        "done",
        "not-sent"
      ]
    },
    "enquiries": {
      "status": [
        "new",
        "called",
        "booked",
        "declined"
      ]
    },
    "messages": {
      "kind": [
        "order-confirmation",
        "order-confirmation-phone",
        "order-ready",
        "order-cancelled-ran-out",
        "order-cancelled-too-busy",
        "order-cancelled-customer-asked",
        "order-cancelled-closed",
        "order-cancelled-other",
        "order-cancelled-by-you",
        "order-confirmation-prepaid",
        "order-ready-prepaid",
        "card-money-returned",
        "card-money-kept",
        "order-receipt",
        "enquiry-received",
        "order-confirmation-paid",
        "order-ready-paid",
        "order-cancelled-paid",
        "order-cancelled-paid-by-you",
        "order-refunded",
        "order-ready-text",
        "review-request",
        "review-reminder",
        "delivery-confirmation",
        "delivery-confirmation-phone",
        "delivery-cancelled",
        "delivery-not-delivered",
        "delivery-receipt"
      ],
      "status": [
        "queued",
        "sent",
        "failed",
        "skipped"
      ],
      "skip_reason": [
        "overtaken",
        "paid",
        "void",
        "no-longer-needed",
        "by-hand"
      ]
    }
  },
  "validation": {
    "settings": {
      "phone": {
        "format": "phone"
      },
      "tax_rate": {
        "min": 0,
        "max": 100
      },
      "slot_minutes": {
        "min": 5,
        "max": 120
      },
      "slot_capacity": {
        "min": 1,
        "max": 200
      },
      "lead_minutes": {
        "min": 0,
        "max": 720
      },
      "preorder_days": {
        "min": 0,
        "max": 14
      },
      "prep_minutes": {
        "min": 0,
        "max": 240
      },
      "max_items": {
        "min": 1,
        "max": 200
      },
      "pay_hold_minutes": {
        "min": 3,
        "max": 30
      },
      "first_order_number": {
        "min": 1
      },
      "email": {
        "format": "email"
      },
      "review_link": {
        "format": "url"
      }
    },
    "menu_items": {
      "stock_today": {
        "min": 0
      }
    },
    "delivery_areas": {
      "fee": {
        "min": 0
      },
      "free_from": {
        "min": 0
      },
      "least": {
        "min": 0
      },
      "minutes": {
        "min": 5,
        "max": 240
      }
    },
    "customers": {
      "email": {
        "format": "email"
      },
      "phone": {
        "format": "phone"
      }
    },
    "orders": {
      "phone": {
        "format": "phone"
      },
      "email": {
        "format": "email"
      },
      "vat_in_prices": {
        "min": 0,
        "max": 1
      },
      "fee_taxed": {
        "min": 0,
        "max": 1
      }
    },
    "order_items": {
      "qty": {
        "min": 1,
        "max": 20
      }
    },
    "payment_refunds": {
      "amount": {
        "min": 0.01
      }
    },
    "enquiries": {
      "heads": {
        "min": 6,
        "max": 120
      },
      "phone": {
        "format": "phone"
      },
      "email": {
        "format": "email"
      }
    }
  },
  "formats": {
    "orders": {
      "number": {
        "from": "number_seq"
      }
    },
    "enquiries": {
      "ref": {
        "from": "ref_seq",
        "prefix": "LG-",
        "pad": 4
      }
    }
  },
  "features": [
    {
      "id": "receipts",
      "requires": [
        "invoices"
      ]
    },
    {
      "id": "holiday-closures",
      "requires": [
        "holiday-calendars"
      ]
    },
    {
      "id": "codes",
      "requires": [
        "offers"
      ]
    },
    {
      "id": "gift-cards",
      "requires": [
        "offers"
      ]
    },
    {
      "id": "points",
      "requires": [
        "offers"
      ]
    },
    {
      "id": "ingredients",
      "requires": [
        "inventory"
      ]
    },
    {
      "id": "reviews",
      "requires": [
        "forms"
      ]
    },
    {
      "id": "own-van",
      "requires": [
        "deliveries"
      ]
    }
  ],
  "capacity": {
    "orders": {
      "kind": "slot",
      "slot": "pickup_at",
      "amount": 1,
      "perSlot": {
        "table": "settings",
        "column": "slot_capacity"
      },
      "slotMinutes": {
        "table": "settings",
        "column": "slot_minutes"
      },
      "countWhere": {
        "column": "status",
        "values": [
          "paying",
          "placed",
          "confirmed",
          "preparing",
          "ready",
          "on_way",
          "picked_up",
          "delivered"
        ]
      },
      "hours": {
        "table": "hours",
        "weekday": "weekday",
        "open": "open",
        "opens": "opens",
        "closes": "closes"
      },
      "closures": {
        "table": "closures",
        "from": "from_date",
        "to": "to_date",
        "active": "active"
      },
      "pauses": {
        "table": "slot_pauses",
        "slot": "slot_at",
        "active": "active"
      },
      "noticeMinutes": {
        "table": "settings",
        "column": "lead_minutes"
      },
      "windowDays": {
        "table": "settings",
        "column": "preorder_days"
      }
    },
    "order_items": {
      "kind": "parent",
      "via": "menu_item_id",
      "size": {
        "column": "stock_today",
        "onDay": "stock_on"
      },
      "amount": "qty",
      "day": {
        "column": "pickup_at",
        "via": "order_id"
      },
      "countWhere": {
        "column": "status",
        "values": [
          "paying",
          "placed",
          "confirmed",
          "preparing",
          "ready",
          "on_way",
          "picked_up",
          "delivered"
        ],
        "via": "order_id"
      }
    }
  },
  "states": {
    "orders": {
      "column": "status",
      "initial": "placed",
      "starts": [
        "paying"
      ],
      "strict": true,
      "moves": {
        "paying": [
          {
            "to": "placed",
            "requires": {
              "where": [
                {
                  "column": "cancel_code",
                  "isNull": true
                },
                {
                  "column": "may_cook",
                  "eq": 1
                }
              ],
              "noPaymentInFlight": true
            }
          },
          {
            "to": "cancelled",
            "requires": {
              "where": [
                {
                  "column": "cancel_code",
                  "isNull": false
                }
              ]
            }
          }
        ],
        "placed": [
          "confirmed",
          {
            "to": "cancelled",
            "requires": {
              "where": [
                {
                  "column": "cancel_code",
                  "isNull": false
                }
              ]
            }
          }
        ],
        "confirmed": [
          "preparing",
          {
            "to": "cancelled",
            "requires": {
              "where": [
                {
                  "column": "cancel_code",
                  "isNull": false
                }
              ]
            }
          },
          {
            "to": "placed",
            "roles": [
              "kitchen",
              "manager"
            ],
            "undo": true,
            "requires": {
              "time": {
                "before": {
                  "column": "confirmed_at",
                  "plus": {
                    "minutes": 1
                  }
                }
              }
            }
          }
        ],
        "preparing": [
          "ready",
          {
            "to": "cancelled",
            "requires": {
              "where": [
                {
                  "column": "cancel_code",
                  "isNull": false
                }
              ]
            }
          },
          {
            "to": "confirmed",
            "roles": [
              "kitchen",
              "manager"
            ],
            "undo": true,
            "requires": {
              "time": {
                "before": {
                  "column": "preparing_at",
                  "plus": {
                    "minutes": 1
                  }
                }
              }
            }
          }
        ],
        "ready": [
          {
            "to": "picked_up",
            "requires": {
              "where": [
                {
                  "column": "way",
                  "eq": "pickup"
                },
                {
                  "column": "paid_method",
                  "isNull": false
                },
                {
                  "column": "method_ok",
                  "eq": 1
                }
              ]
            }
          },
          {
            "to": "cancelled",
            "requires": {
              "where": [
                {
                  "column": "cancel_code",
                  "isNull": false
                }
              ]
            }
          },
          {
            "to": "not_collected",
            "roles": [
              "manager"
            ],
            "requires": {
              "where": [
                {
                  "column": "way",
                  "eq": "pickup"
                }
              ]
            }
          },
          {
            "to": "on_way",
            "requires": {
              "where": [
                {
                  "column": "way",
                  "eq": "delivery"
                }
              ]
            }
          },
          {
            "to": "delivered",
            "requires": {
              "where": [
                {
                  "column": "way",
                  "eq": "delivery"
                },
                {
                  "column": "paid_method",
                  "isNull": false
                },
                {
                  "column": "method_ok",
                  "eq": 1
                }
              ]
            }
          },
          {
            "to": "preparing",
            "roles": [
              "kitchen",
              "manager"
            ],
            "undo": true,
            "requires": {
              "time": {
                "before": {
                  "column": "ready_at",
                  "plus": {
                    "minutes": 1
                  }
                }
              }
            }
          }
        ],
        "on_way": [
          {
            "to": "delivered",
            "requires": {
              "where": [
                {
                  "column": "paid_method",
                  "isNull": false
                },
                {
                  "column": "method_ok",
                  "eq": 1
                }
              ]
            }
          },
          {
            "to": "cancelled",
            "requires": {
              "where": [
                {
                  "column": "cancel_code",
                  "isNull": false
                }
              ]
            }
          },
          {
            "to": "not_collected",
            "roles": [
              "kitchen",
              "manager"
            ]
          },
          {
            "to": "ready",
            "roles": [
              "kitchen",
              "manager"
            ],
            "undo": true,
            "requires": {
              "time": {
                "before": {
                  "column": "on_way_at",
                  "plus": {
                    "minutes": 1
                  }
                }
              }
            }
          }
        ],
        "picked_up": [
          {
            "to": "ready",
            "roles": [
              "manager"
            ],
            "undo": true,
            "clears": [
              "paid_method",
              "rest_paid_by"
            ],
            "requires": {
              "where": [
                {
                  "column": "back_ok",
                  "eq": 1
                }
              ]
            }
          }
        ],
        "delivered": [
          {
            "to": "on_way",
            "roles": [
              "manager"
            ],
            "undo": true,
            "clears": [
              "paid_method",
              "rest_paid_by"
            ],
            "requires": {
              "where": [
                {
                  "column": "back_ok",
                  "eq": 1
                }
              ]
            }
          }
        ]
      },
      "create": {
        "requires": {
          "where": [
            {
              "column": "way_ok",
              "eq": 1
            },
            {
              "column": "may_start",
              "eq": 1
            }
          ]
        }
      },
      "lock": {
        "when": [
          "picked_up",
          "delivered",
          "cancelled",
          "not_collected"
        ],
        "except": [
          "link_stopped",
          "address_line1",
          "address_line2",
          "postcode",
          "town",
          "door_note",
          "delivery_state",
          "delivery_stage",
          "delivery_ended_at",
          "delivery_note",
          "window_from",
          "window_to",
          "delivery_day",
          "again_on",
          "van_receipt"
        ]
      },
      "children": {
        "order_items": {
          "via": "order_id",
          "lock": true
        },
        "order_codes": {
          "via": "order_id",
          "lock": true
        },
        "payments": {
          "via": "order_id",
          "createIn": [
            "paying",
            "placed",
            "confirmed",
            "preparing",
            "ready",
            "on_way"
          ]
        }
      },
      "timed": [
        {
          "from": "paying",
          "to": "cancelled",
          "at": {
            "column": "placed_at",
            "plus": {
              "minutes": {
                "table": "settings",
                "column": "pay_hold_minutes"
              }
            }
          },
          "set": {
            "cancel_code": "unpaid"
          },
          "waitsForPayment": true
        },
        {
          "from": "ready",
          "to": "not_collected",
          "at": {
            "column": "pickup_at",
            "time": {
              "hours": {
                "table": "hours",
                "weekday": "weekday",
                "open": "open",
                "closes": "closes"
              },
              "edge": "closes"
            }
          }
        },
        {
          "from": "placed",
          "to": "cancelled",
          "at": {
            "column": "pickup_at",
            "time": {
              "hours": {
                "table": "hours",
                "weekday": "weekday",
                "open": "open",
                "closes": "closes"
              },
              "edge": "closes"
            },
            "plus": {
              "minutes": 30
            }
          },
          "set": {
            "cancel_code": "closed"
          }
        },
        {
          "from": "confirmed",
          "to": "cancelled",
          "at": {
            "column": "pickup_at",
            "time": {
              "hours": {
                "table": "hours",
                "weekday": "weekday",
                "open": "open",
                "closes": "closes"
              },
              "edge": "closes"
            },
            "plus": {
              "minutes": 30
            }
          },
          "set": {
            "cancel_code": "closed"
          }
        },
        {
          "from": "preparing",
          "to": "cancelled",
          "at": {
            "column": "pickup_at",
            "time": {
              "hours": {
                "table": "hours",
                "weekday": "weekday",
                "open": "open",
                "closes": "closes"
              },
              "edge": "closes"
            },
            "plus": {
              "minutes": 30
            }
          },
          "set": {
            "cancel_code": "closed"
          }
        }
      ]
    },
    "enquiries": {
      "column": "status",
      "initial": "new",
      "moves": {
        "new": [
          "called",
          "booked",
          "declined"
        ],
        "called": [
          "booked",
          "declined"
        ]
      }
    }
  },
  "publicAccess": [
    {
      "table": "customers",
      "methods": [
        "GET",
        "PATCH"
      ],
      "select": [
        "name",
        "email"
      ],
      "writable": [
        "name"
      ],
      "claim": {
        "verify": "email-link",
        "email": "email"
      },
      "humanCheck": true,
      "forget": {
        "columns": [
          "email",
          "name",
          "phone",
          "opt_in"
        ],
        "stamp": "forgotten_at",
        "links": true,
        "copies": true
      }
    },
    {
      "table": "orders",
      "methods": [
        "GET",
        "PATCH"
      ],
      "level": "verified",
      "claimedBy": {
        "table": "customers",
        "column": "customer_id"
      },
      "select": [
        "id",
        "number",
        "status",
        "channel",
        "pickup_at",
        "name",
        "phone",
        "email",
        "note",
        "item_count",
        "subtotal",
        "tax_rate",
        "discount",
        "net",
        "vat_in_prices",
        "tax",
        "total",
        "paid",
        "due",
        "to_pay",
        "online_taken",
        "online_paid",
        "online_refunded",
        "paid_method",
        "rest_paid_by",
        "cancel_code",
        "cancel_dish",
        "cancel_note",
        "placed_at",
        "confirmed_at",
        "preparing_at",
        "ready_at",
        "picked_up_at",
        "cancelled_at",
        "not_collected_at",
        "link_expires",
        "way",
        "area_name",
        "delivery_fee",
        "deliver_at",
        "door_way",
        "address_line1",
        "address_line2",
        "postcode",
        "town",
        "door_note",
        "on_way_at",
        "delivery_stage",
        "window_from",
        "window_to"
      ],
      "writable": [
        "status",
        "cancel_code"
      ],
      "writableValues": {
        "status": [
          "cancelled",
          "placed"
        ],
        "cancel_code": [
          "self"
        ]
      },
      "writableWhen": {
        "status": [
          "placed",
          "paying"
        ]
      }
    },
    {
      "table": "payments",
      "methods": [
        "GET"
      ],
      "level": "verified",
      "visibleWith": {
        "table": "orders",
        "via": "order_id"
      },
      "select": [
        "id",
        "order_id",
        "method",
        "amount",
        "returned",
        "kept",
        "card_last4"
      ]
    },
    {
      "table": "order_items",
      "methods": [
        "GET"
      ],
      "level": "verified",
      "visibleWith": {
        "table": "orders",
        "via": "order_id"
      },
      "select": [
        "id",
        "order_id",
        "position",
        "menu_item_id",
        "qty",
        "note",
        "name",
        "unit_price",
        "options_total",
        "unit_total",
        "line_total",
        "discount"
      ]
    },
    {
      "table": "order_item_modifiers",
      "methods": [
        "GET"
      ],
      "level": "verified",
      "visibleWith": {
        "table": "order_items",
        "via": "order_item_id"
      },
      "select": [
        "id",
        "order_item_id",
        "modifier_id",
        "name",
        "price_delta"
      ]
    },
    {
      "table": "orders",
      "kind": "availability",
      "methods": [
        "GET"
      ]
    },
    {
      "table": "order_items",
      "kind": "availability",
      "methods": [
        "GET"
      ],
      "showLeft": {
        "below": 5
      }
    },
    {
      "table": "menu_items",
      "kind": "availability",
      "methods": [
        "GET"
      ],
      "words": "inventory:stock"
    },
    {
      "table": "menu_categories",
      "methods": [
        "GET"
      ],
      "select": [
        "id",
        "slug",
        "name",
        "position",
        "icon",
        "tint"
      ]
    },
    {
      "table": "menu_items",
      "methods": [
        "GET"
      ],
      "select": [
        "id",
        "category_id",
        "slug",
        "name",
        "description",
        "price",
        "image",
        "featured",
        "tags",
        "position",
        "hue",
        "allergens",
        "popular"
      ],
      "filters": [
        {
          "column": "available",
          "op": "eq",
          "value": true
        },
        {
          "column": "online",
          "op": "eq",
          "value": true
        }
      ],
      "pictures": [
        "image"
      ],
      "counted": "Dishes"
    },
    {
      "table": "modifier_groups",
      "methods": [
        "GET"
      ],
      "select": [
        "id",
        "item_id",
        "slug",
        "name",
        "kind",
        "min",
        "max",
        "hint",
        "position"
      ]
    },
    {
      "table": "modifiers",
      "methods": [
        "GET"
      ],
      "select": [
        "id",
        "group_id",
        "slug",
        "name",
        "price_delta",
        "position",
        "allergens"
      ],
      "filters": [
        {
          "column": "available",
          "op": "eq",
          "value": true
        }
      ]
    },
    {
      "table": "hours",
      "methods": [
        "GET"
      ],
      "select": [
        "id",
        "weekday",
        "open",
        "opens",
        "closes"
      ]
    },
    {
      "table": "closures",
      "methods": [
        "GET"
      ],
      "select": [
        "id",
        "from_date",
        "to_date",
        "reason"
      ],
      "filters": [
        {
          "column": "active",
          "op": "eq",
          "value": true
        },
        {
          "column": "to_date",
          "op": "from-today"
        }
      ]
    },
    {
      "table": "settings",
      "methods": [
        "GET"
      ],
      "select": [
        "id",
        "venue_name",
        "headline",
        "intro",
        "about",
        "address",
        "area",
        "directions",
        "phone",
        "photo_hero",
        "photo_street",
        "photo_closed",
        "photo_store",
        "tagline",
        "accent",
        "accent_dark",
        "skin",
        "accent_2",
        "accent_2_dark",
        "page_bg",
        "page_bg_dark",
        "surface_bg",
        "surface_bg_dark",
        "heading_face",
        "text_face",
        "shape",
        "home_sections",
        "announcement_on",
        "announcement_text",
        "announcement_link",
        "announcement_link_label",
        "footer_contact",
        "footer_links",
        "tax_rate",
        "slot_minutes",
        "lead_minutes",
        "preorder_days",
        "prep_minutes",
        "max_items",
        "online_on",
        "auto_refund",
        "ready_text_on",
        "eu_on",
        "vat_in_prices",
        "email",
        "reviews_on",
        "reviews_public",
        "review_link",
        "reviews_publish",
        "delivery_on",
        "door_cash",
        "door_card"
      ],
      "pictures": [
        "photo_hero",
        "photo_street",
        "photo_closed",
        "photo_store"
      ],
      "everySurface": true
    },
    {
      "table": "points_rules",
      "methods": [
        "GET"
      ],
      "select": [
        "points_on",
        "points_rated",
        "points_by",
        "points_each",
        "points_from",
        "points_months",
        "points_warn_days",
        "points_terms"
      ]
    },
    {
      "table": "orders",
      "methods": [
        "POST"
      ],
      "humanCheck": true,
      "level": "verified",
      "select": [
        "id",
        "number",
        "status",
        "channel",
        "pickup_at",
        "note",
        "item_count",
        "subtotal",
        "tax_rate",
        "discount",
        "net",
        "vat_in_prices",
        "tax",
        "total",
        "paid",
        "due",
        "to_pay",
        "online_taken",
        "online_paid",
        "online_refunded",
        "paid_method",
        "rest_paid_by",
        "cancel_code",
        "cancel_dish",
        "cancel_note",
        "placed_at",
        "confirmed_at",
        "preparing_at",
        "ready_at",
        "picked_up_at",
        "cancelled_at",
        "not_collected_at",
        "link_expires",
        "way",
        "area_name",
        "delivery_fee",
        "deliver_at",
        "door_way",
        "on_way_at",
        "delivery_stage",
        "window_from",
        "window_to"
      ],
      "writable": [
        "name",
        "email",
        "phone",
        "language",
        "pickup_at",
        "note",
        "client_key",
        "opt_in",
        "texts_ok",
        "legal_version",
        "no_review_request",
        "points_each",
        "points_by",
        "points_from"
      ],
      "requires": [
        "name",
        "email"
      ],
      "requireSetting": [
        {
          "table": "settings",
          "column": "online_on"
        }
      ],
      "claimedBy": {
        "table": "customers",
        "column": "customer_id",
        "optional": true
      },
      "identity": {
        "table": "customers",
        "email": "email",
        "link": "customer_id",
        "fill": {
          "name": "name",
          "language": "language",
          "phone": "phone"
        }
      },
      "consent": {
        "column": "opt_in",
        "purpose": "newsletter",
        "wording": {
          "version": 1,
          "text": {
            "en-US": "Email me news and offers from {venue}\nEvery email has a link to stop them.",
            "de-DE": "Schick mir Neuigkeiten und Angebote von {venue} per E-Mail\nJede E-Mail enthält einen Link, mit dem du sie abbestellen kannst.",
            "fr-FR": "M’envoyer par e-mail les nouvelles et les offres de {venue}\nChaque e-mail contient un lien pour ne plus les recevoir.",
            "da-DK": "Send mig nyheder og tilbud fra {venue} på mail\nHver mail har et link, så du kan stoppe dem.",
            "cs-CZ": "Chci dostávat e-mailem novinky a nabídky od {venue}\nKaždý e-mail obsahuje odkaz, kterým je můžete odhlásit.",
            "ar-EG": "راسلوني بالبريد الإلكتروني بأخبار {venue} وعروضه\nكل رسالة فيها رابط لإيقاف هذه الرسائل.",
            "zh-CN": "通过邮件给我发送{venue}的消息和优惠\n每封邮件都附有停止接收的链接。",
            "zh-TW": "以電子郵件寄送{venue}的消息與優惠給我\n每封郵件都附有停止接收的連結。"
          }
        }
      },
      "textConsent": {
        "column": "texts_ok",
        "phone": "phone",
        "class": "service",
        "wording": {
          "version": 1,
          "text": {
            "en-US": "Text me when my order is ready\nOne text when it's ready to collect.\nOptional. You can stop at any time; each text tells you how.",
            "de-DE": "SMS, wenn meine Bestellung fertig ist\nEine SMS, sobald sie abholbereit ist.\nFreiwillig. Sie können jederzeit abbestellen; jede SMS sagt Ihnen, wie.",
            "fr-FR": "M’envoyer un SMS quand ma commande est prête\nUn seul SMS, quand elle est prête à retirer.\nFacultatif. Vous pouvez arrêter à tout moment ; chaque SMS vous indique comment.",
            "da-DK": "Send mig en sms, når min bestilling er klar\nÉn sms, når den er klar til afhentning.\nFrivilligt. Du kan stoppe når som helst; hver sms fortæller dig hvordan.",
            "cs-CZ": "Pošlete mi SMS, až bude objednávka hotová\nJedna SMS, až bude připravená k vyzvednutí.\nNepovinné. Odhlásit se můžete kdykoli; každá SMS vám řekne jak.",
            "ar-EG": "أرسلوا لي رسالة عندما يكون طلبي جاهزًا\nرسالة واحدة عندما يصبح جاهزًا للاستلام.\nاختياري. يمكنك الإيقاف في أي وقت، وكل رسالة توضح لك الطريقة.",
            "zh-CN": "订单备好后短信通知我\n备好可取餐时发送一条短信。\n可选。您可随时退订，每条短信都会说明退订方式。",
            "zh-TW": "餐點備妥後以簡訊通知我\n備妥可取餐時傳送一則簡訊。\n可選。您可隨時退訂，每則簡訊都會說明退訂方式。"
          }
        }
      },
      "shareLink": "link_token",
      "anonymous": {
        "perValue": {
          "columns": [
            "email"
          ],
          "n": 10
        },
        "perIpHour": 10,
        "perKeyHour": 300,
        "plainText": [
          "name",
          {
            "column": "note",
            "digits": 4,
            "max": 140
          }
        ]
      },
      "maxOpen": {
        "column": "status",
        "values": [
          "paying",
          "placed",
          "confirmed",
          "preparing",
          "ready",
          "on_way"
        ],
        "n": 3,
        "upcoming": "pickup_at"
      },
      "children": {
        "order_items": {
          "via": "order_id",
          "writable": [
            "menu_item_id",
            "qty",
            "note"
          ],
          "select": [
            "id",
            "position",
            "menu_item_id",
            "qty",
            "note",
            "name",
            "unit_price",
            "options_total",
            "unit_total",
            "line_total",
            "discount"
          ],
          "position": "position",
          "min": 1,
          "max": 20,
          "plainText": [
            {
              "column": "note",
              "digits": 4,
              "max": 80
            }
          ],
          "sumMax": {
            "column": "qty",
            "max": {
              "table": "settings",
              "column": "max_items"
            }
          },
          "children": {
            "order_item_modifiers": {
              "via": "order_item_id",
              "writable": [
                "modifier_id"
              ],
              "select": [
                "id",
                "modifier_id",
                "name",
                "price_delta"
              ],
              "max": 20,
              "agrees": [
                {
                  "column": "modifier_id",
                  "path": [
                    "group_id",
                    "item_id"
                  ],
                  "eq": {
                    "parent": "menu_item_id"
                  }
                }
              ],
              "counts": [
                {
                  "by": [
                    "modifier_id",
                    "group_id"
                  ],
                  "every": {
                    "column": "item_id",
                    "eq": {
                      "parent": "menu_item_id"
                    }
                  },
                  "min": "min",
                  "max": "max"
                }
              ]
            }
          }
        },
        "order_codes": {
          "via": "order_id",
          "writable": [
            "typed"
          ],
          "select": [
            "id",
            "typed"
          ],
          "max": 12
        },
        "payments": {
          "via": "order_id",
          "writable": [
            "card_code"
          ],
          "select": [
            "id",
            "amount",
            "card_last4"
          ],
          "max": 1
        }
      },
      "dryRun": true,
      "expect": "total",
      "clientKey": "client_key"
    },
    {
      "table": "enquiries",
      "methods": [
        "POST"
      ],
      "humanCheck": true,
      "select": [
        "id",
        "ref",
        "heads",
        "wanted_on",
        "status"
      ],
      "writable": [
        "heads",
        "wanted_on",
        "notes",
        "name",
        "phone",
        "email",
        "language",
        "client_key"
      ],
      "requires": [
        "heads",
        "wanted_on",
        "name",
        "phone",
        "email"
      ],
      "anonymous": {
        "perValue": {
          "columns": [
            "email"
          ],
          "n": 5
        },
        "perIpHour": 3,
        "perKeyHour": 60,
        "plainText": [
          "name",
          {
            "column": "notes",
            "digits": 4,
            "max": 200
          }
        ]
      },
      "clientKey": "client_key"
    },
    {
      "table": "orders",
      "key": "link",
      "methods": [
        "GET",
        "PATCH"
      ],
      "select": [
        "id",
        "number",
        "status",
        "channel",
        "pickup_at",
        "name",
        "phone",
        "email",
        "note",
        "item_count",
        "subtotal",
        "tax_rate",
        "discount",
        "net",
        "vat_in_prices",
        "tax",
        "total",
        "paid",
        "due",
        "to_pay",
        "online_taken",
        "online_paid",
        "online_refunded",
        "paid_method",
        "rest_paid_by",
        "cancel_code",
        "cancel_dish",
        "cancel_note",
        "placed_at",
        "confirmed_at",
        "preparing_at",
        "ready_at",
        "picked_up_at",
        "cancelled_at",
        "not_collected_at",
        "link_expires",
        "way",
        "area_name",
        "delivery_fee",
        "deliver_at",
        "door_way",
        "address_line1",
        "address_line2",
        "postcode",
        "town",
        "door_note",
        "on_way_at",
        "delivery_stage",
        "window_from",
        "window_to"
      ],
      "claim": {
        "by": "token",
        "column": "link_token",
        "expires": "link_expires",
        "stopped": "link_stopped",
        "own": true,
        "address": "email"
      },
      "writable": [
        "status",
        "cancel_code"
      ],
      "writableValues": {
        "status": [
          "cancelled",
          "placed"
        ],
        "cancel_code": [
          "self"
        ]
      },
      "writableWhen": {
        "status": [
          "placed",
          "paying"
        ]
      }
    },
    {
      "table": "payments",
      "key": "link",
      "methods": [
        "GET"
      ],
      "level": "verified",
      "visibleWith": {
        "table": "orders",
        "via": "order_id"
      },
      "select": [
        "id",
        "order_id",
        "method",
        "amount",
        "returned",
        "kept",
        "card_last4"
      ]
    },
    {
      "table": "order_items",
      "key": "link",
      "methods": [
        "GET"
      ],
      "level": "verified",
      "visibleWith": {
        "table": "orders",
        "via": "order_id"
      },
      "select": [
        "id",
        "order_id",
        "position",
        "menu_item_id",
        "qty",
        "note",
        "name",
        "unit_price",
        "options_total",
        "unit_total",
        "line_total",
        "discount"
      ]
    },
    {
      "table": "order_item_modifiers",
      "key": "link",
      "methods": [
        "GET"
      ],
      "level": "verified",
      "visibleWith": {
        "table": "order_items",
        "via": "order_item_id"
      },
      "select": [
        "id",
        "order_item_id",
        "modifier_id",
        "name",
        "price_delta"
      ]
    },
    {
      "table": "orders",
      "methods": [
        "POST"
      ],
      "humanCheck": true,
      "level": "verified",
      "select": [
        "id",
        "number",
        "status",
        "channel",
        "pickup_at",
        "note",
        "item_count",
        "subtotal",
        "tax_rate",
        "discount",
        "net",
        "vat_in_prices",
        "tax",
        "total",
        "paid",
        "due",
        "to_pay",
        "online_taken",
        "online_paid",
        "online_refunded",
        "paid_method",
        "rest_paid_by",
        "cancel_code",
        "cancel_dish",
        "cancel_note",
        "placed_at",
        "confirmed_at",
        "preparing_at",
        "ready_at",
        "picked_up_at",
        "cancelled_at",
        "not_collected_at",
        "link_expires",
        "way",
        "area_name",
        "delivery_fee",
        "deliver_at",
        "door_way",
        "on_way_at",
        "delivery_stage",
        "window_from",
        "window_to"
      ],
      "writable": [
        "name",
        "email",
        "phone",
        "language",
        "pickup_at",
        "note",
        "client_key",
        "opt_in",
        "texts_ok",
        "legal_version",
        "no_review_request",
        "points_each",
        "points_by",
        "points_from"
      ],
      "requires": [
        "name",
        "email"
      ],
      "requireSetting": [
        {
          "table": "settings",
          "column": "online_on"
        }
      ],
      "claimedBy": {
        "table": "customers",
        "column": "customer_id",
        "optional": true
      },
      "identity": {
        "table": "customers",
        "email": "email",
        "link": "customer_id",
        "fill": {
          "name": "name",
          "language": "language",
          "phone": "phone"
        }
      },
      "consent": {
        "column": "opt_in",
        "purpose": "newsletter",
        "wording": {
          "version": 1,
          "text": {
            "en-US": "Email me news and offers from {venue}\nEvery email has a link to stop them.",
            "de-DE": "Schick mir Neuigkeiten und Angebote von {venue} per E-Mail\nJede E-Mail enthält einen Link, mit dem du sie abbestellen kannst.",
            "fr-FR": "M’envoyer par e-mail les nouvelles et les offres de {venue}\nChaque e-mail contient un lien pour ne plus les recevoir.",
            "da-DK": "Send mig nyheder og tilbud fra {venue} på mail\nHver mail har et link, så du kan stoppe dem.",
            "cs-CZ": "Chci dostávat e-mailem novinky a nabídky od {venue}\nKaždý e-mail obsahuje odkaz, kterým je můžete odhlásit.",
            "ar-EG": "راسلوني بالبريد الإلكتروني بأخبار {venue} وعروضه\nكل رسالة فيها رابط لإيقاف هذه الرسائل.",
            "zh-CN": "通过邮件给我发送{venue}的消息和优惠\n每封邮件都附有停止接收的链接。",
            "zh-TW": "以電子郵件寄送{venue}的消息與優惠給我\n每封郵件都附有停止接收的連結。"
          }
        }
      },
      "textConsent": {
        "column": "texts_ok",
        "phone": "phone",
        "class": "service",
        "wording": {
          "version": 1,
          "text": {
            "en-US": "Text me when my order is ready\nOne text when it's ready to collect.\nOptional. You can stop at any time; each text tells you how.",
            "de-DE": "SMS, wenn meine Bestellung fertig ist\nEine SMS, sobald sie abholbereit ist.\nFreiwillig. Sie können jederzeit abbestellen; jede SMS sagt Ihnen, wie.",
            "fr-FR": "M’envoyer un SMS quand ma commande est prête\nUn seul SMS, quand elle est prête à retirer.\nFacultatif. Vous pouvez arrêter à tout moment ; chaque SMS vous indique comment.",
            "da-DK": "Send mig en sms, når min bestilling er klar\nÉn sms, når den er klar til afhentning.\nFrivilligt. Du kan stoppe når som helst; hver sms fortæller dig hvordan.",
            "cs-CZ": "Pošlete mi SMS, až bude objednávka hotová\nJedna SMS, až bude připravená k vyzvednutí.\nNepovinné. Odhlásit se můžete kdykoli; každá SMS vám řekne jak.",
            "ar-EG": "أرسلوا لي رسالة عندما يكون طلبي جاهزًا\nرسالة واحدة عندما يصبح جاهزًا للاستلام.\nاختياري. يمكنك الإيقاف في أي وقت، وكل رسالة توضح لك الطريقة.",
            "zh-CN": "订单备好后短信通知我\n备好可取餐时发送一条短信。\n可选。您可随时退订，每条短信都会说明退订方式。",
            "zh-TW": "餐點備妥後以簡訊通知我\n備妥可取餐時傳送一則簡訊。\n可選。您可隨時退訂，每則簡訊都會說明退訂方式。"
          }
        }
      },
      "shareLink": "link_token",
      "anonymous": {
        "perValue": {
          "columns": [
            "email"
          ],
          "n": 10
        },
        "perIpHour": 10,
        "perKeyHour": 300,
        "plainText": [
          "name",
          {
            "column": "note",
            "digits": 4,
            "max": 140
          }
        ]
      },
      "maxOpen": {
        "column": "status",
        "values": [
          "paying",
          "placed",
          "confirmed",
          "preparing",
          "ready",
          "on_way"
        ],
        "n": 3,
        "upcoming": "pickup_at"
      },
      "children": {
        "order_items": {
          "via": "order_id",
          "writable": [
            "menu_item_id",
            "qty",
            "note"
          ],
          "select": [
            "id",
            "position",
            "menu_item_id",
            "qty",
            "note",
            "name",
            "unit_price",
            "options_total",
            "unit_total",
            "line_total",
            "discount"
          ],
          "position": "position",
          "min": 1,
          "max": 20,
          "plainText": [
            {
              "column": "note",
              "digits": 4,
              "max": 80
            }
          ],
          "sumMax": {
            "column": "qty",
            "max": {
              "table": "settings",
              "column": "max_items"
            }
          },
          "children": {
            "order_item_modifiers": {
              "via": "order_item_id",
              "writable": [
                "modifier_id"
              ],
              "select": [
                "id",
                "modifier_id",
                "name",
                "price_delta"
              ],
              "max": 20,
              "agrees": [
                {
                  "column": "modifier_id",
                  "path": [
                    "group_id",
                    "item_id"
                  ],
                  "eq": {
                    "parent": "menu_item_id"
                  }
                }
              ],
              "counts": [
                {
                  "by": [
                    "modifier_id",
                    "group_id"
                  ],
                  "every": {
                    "column": "item_id",
                    "eq": {
                      "parent": "menu_item_id"
                    }
                  },
                  "min": "min",
                  "max": "max"
                }
              ]
            }
          }
        },
        "order_codes": {
          "via": "order_id",
          "writable": [
            "typed"
          ],
          "select": [
            "id",
            "typed"
          ],
          "max": 12
        },
        "payments": {
          "via": "order_id",
          "writable": [
            "card_code"
          ],
          "select": [
            "id",
            "amount",
            "card_last4"
          ],
          "max": 1
        }
      },
      "dryRun": true,
      "expect": "total",
      "clientKey": "client_key",
      "defaults": {
        "status": "paying"
      },
      "pay": true,
      "requirePayments": "on"
    },
    {
      "table": "delivery_areas",
      "methods": [
        "GET"
      ],
      "select": [
        "id",
        "name",
        "postcodes",
        "fee",
        "free_from",
        "least",
        "minutes",
        "position"
      ],
      "filters": [
        {
          "column": "active",
          "op": "eq",
          "value": true
        }
      ]
    },
    {
      "table": "orders",
      "methods": [
        "POST"
      ],
      "humanCheck": true,
      "level": "verified",
      "select": [
        "id",
        "number",
        "status",
        "channel",
        "pickup_at",
        "note",
        "item_count",
        "subtotal",
        "tax_rate",
        "discount",
        "net",
        "vat_in_prices",
        "tax",
        "total",
        "paid",
        "due",
        "to_pay",
        "online_taken",
        "online_paid",
        "online_refunded",
        "paid_method",
        "rest_paid_by",
        "cancel_code",
        "cancel_dish",
        "cancel_note",
        "placed_at",
        "confirmed_at",
        "preparing_at",
        "ready_at",
        "picked_up_at",
        "cancelled_at",
        "not_collected_at",
        "link_expires",
        "way",
        "area_name",
        "delivery_fee",
        "deliver_at",
        "door_way",
        "on_way_at",
        "delivery_stage",
        "window_from",
        "window_to"
      ],
      "writable": [
        "name",
        "email",
        "phone",
        "language",
        "pickup_at",
        "note",
        "client_key",
        "opt_in",
        "texts_ok",
        "legal_version",
        "no_review_request",
        "points_each",
        "points_by",
        "points_from",
        "area_id",
        "deliver_at",
        "address_line1",
        "address_line2",
        "postcode",
        "town",
        "door_note"
      ],
      "requires": [
        "name",
        "email",
        "phone",
        "area_id",
        "deliver_at",
        "address_line1"
      ],
      "requireSetting": [
        {
          "table": "settings",
          "column": "online_on"
        },
        {
          "table": "settings",
          "column": "delivery_on"
        }
      ],
      "claimedBy": {
        "table": "customers",
        "column": "customer_id",
        "optional": true
      },
      "identity": {
        "table": "customers",
        "email": "email",
        "link": "customer_id",
        "fill": {
          "name": "name",
          "language": "language",
          "phone": "phone"
        }
      },
      "consent": {
        "column": "opt_in",
        "purpose": "newsletter",
        "wording": {
          "version": 1,
          "text": {
            "en-US": "Email me news and offers from {venue}\nEvery email has a link to stop them.",
            "de-DE": "Schick mir Neuigkeiten und Angebote von {venue} per E-Mail\nJede E-Mail enthält einen Link, mit dem du sie abbestellen kannst.",
            "fr-FR": "M’envoyer par e-mail les nouvelles et les offres de {venue}\nChaque e-mail contient un lien pour ne plus les recevoir.",
            "da-DK": "Send mig nyheder og tilbud fra {venue} på mail\nHver mail har et link, så du kan stoppe dem.",
            "cs-CZ": "Chci dostávat e-mailem novinky a nabídky od {venue}\nKaždý e-mail obsahuje odkaz, kterým je můžete odhlásit.",
            "ar-EG": "راسلوني بالبريد الإلكتروني بأخبار {venue} وعروضه\nكل رسالة فيها رابط لإيقاف هذه الرسائل.",
            "zh-CN": "通过邮件给我发送{venue}的消息和优惠\n每封邮件都附有停止接收的链接。",
            "zh-TW": "以電子郵件寄送{venue}的消息與優惠給我\n每封郵件都附有停止接收的連結。"
          }
        }
      },
      "textConsent": {
        "column": "texts_ok",
        "phone": "phone",
        "class": "service",
        "wording": {
          "version": 1,
          "text": {
            "en-US": "Text me when my order is ready\nOne text when it's ready to collect.\nOptional. You can stop at any time; each text tells you how.",
            "de-DE": "SMS, wenn meine Bestellung fertig ist\nEine SMS, sobald sie abholbereit ist.\nFreiwillig. Sie können jederzeit abbestellen; jede SMS sagt Ihnen, wie.",
            "fr-FR": "M’envoyer un SMS quand ma commande est prête\nUn seul SMS, quand elle est prête à retirer.\nFacultatif. Vous pouvez arrêter à tout moment ; chaque SMS vous indique comment.",
            "da-DK": "Send mig en sms, når min bestilling er klar\nÉn sms, når den er klar til afhentning.\nFrivilligt. Du kan stoppe når som helst; hver sms fortæller dig hvordan.",
            "cs-CZ": "Pošlete mi SMS, až bude objednávka hotová\nJedna SMS, až bude připravená k vyzvednutí.\nNepovinné. Odhlásit se můžete kdykoli; každá SMS vám řekne jak.",
            "ar-EG": "أرسلوا لي رسالة عندما يكون طلبي جاهزًا\nرسالة واحدة عندما يصبح جاهزًا للاستلام.\nاختياري. يمكنك الإيقاف في أي وقت، وكل رسالة توضح لك الطريقة.",
            "zh-CN": "订单备好后短信通知我\n备好可取餐时发送一条短信。\n可选。您可随时退订，每条短信都会说明退订方式。",
            "zh-TW": "餐點備妥後以簡訊通知我\n備妥可取餐時傳送一則簡訊。\n可選。您可隨時退訂，每則簡訊都會說明退訂方式。"
          }
        }
      },
      "shareLink": "link_token",
      "anonymous": {
        "perValue": {
          "columns": [
            "email"
          ],
          "n": 10
        },
        "perIpHour": 10,
        "perKeyHour": 300,
        "plainText": [
          "name",
          {
            "column": "note",
            "digits": 4,
            "max": 140
          },
          {
            "column": "door_note",
            "digits": 4,
            "max": 140
          }
        ]
      },
      "maxOpen": {
        "column": "status",
        "values": [
          "paying",
          "placed",
          "confirmed",
          "preparing",
          "ready",
          "on_way"
        ],
        "n": 3,
        "upcoming": "pickup_at"
      },
      "children": {
        "order_items": {
          "via": "order_id",
          "writable": [
            "menu_item_id",
            "qty",
            "note"
          ],
          "select": [
            "id",
            "position",
            "menu_item_id",
            "qty",
            "note",
            "name",
            "unit_price",
            "options_total",
            "unit_total",
            "line_total",
            "discount"
          ],
          "position": "position",
          "min": 1,
          "max": 20,
          "plainText": [
            {
              "column": "note",
              "digits": 4,
              "max": 80
            }
          ],
          "sumMax": {
            "column": "qty",
            "max": {
              "table": "settings",
              "column": "max_items"
            }
          },
          "children": {
            "order_item_modifiers": {
              "via": "order_item_id",
              "writable": [
                "modifier_id"
              ],
              "select": [
                "id",
                "modifier_id",
                "name",
                "price_delta"
              ],
              "max": 20,
              "agrees": [
                {
                  "column": "modifier_id",
                  "path": [
                    "group_id",
                    "item_id"
                  ],
                  "eq": {
                    "parent": "menu_item_id"
                  }
                }
              ],
              "counts": [
                {
                  "by": [
                    "modifier_id",
                    "group_id"
                  ],
                  "every": {
                    "column": "item_id",
                    "eq": {
                      "parent": "menu_item_id"
                    }
                  },
                  "min": "min",
                  "max": "max"
                }
              ]
            }
          }
        },
        "order_codes": {
          "via": "order_id",
          "writable": [
            "typed"
          ],
          "select": [
            "id",
            "typed"
          ],
          "max": 12
        },
        "payments": {
          "via": "order_id",
          "writable": [
            "card_code"
          ],
          "select": [
            "id",
            "amount",
            "card_last4"
          ],
          "max": 1
        }
      },
      "dryRun": true,
      "expect": "total",
      "clientKey": "client_key",
      "defaults": {
        "way": "delivery"
      }
    },
    {
      "table": "orders",
      "methods": [
        "POST"
      ],
      "humanCheck": true,
      "level": "verified",
      "select": [
        "id",
        "number",
        "status",
        "channel",
        "pickup_at",
        "note",
        "item_count",
        "subtotal",
        "tax_rate",
        "discount",
        "net",
        "vat_in_prices",
        "tax",
        "total",
        "paid",
        "due",
        "to_pay",
        "online_taken",
        "online_paid",
        "online_refunded",
        "paid_method",
        "rest_paid_by",
        "cancel_code",
        "cancel_dish",
        "cancel_note",
        "placed_at",
        "confirmed_at",
        "preparing_at",
        "ready_at",
        "picked_up_at",
        "cancelled_at",
        "not_collected_at",
        "link_expires",
        "way",
        "area_name",
        "delivery_fee",
        "deliver_at",
        "door_way",
        "on_way_at",
        "delivery_stage",
        "window_from",
        "window_to"
      ],
      "writable": [
        "name",
        "email",
        "phone",
        "language",
        "pickup_at",
        "note",
        "client_key",
        "opt_in",
        "texts_ok",
        "legal_version",
        "no_review_request",
        "points_each",
        "points_by",
        "points_from",
        "area_id",
        "deliver_at",
        "address_line1",
        "address_line2",
        "postcode",
        "town",
        "door_note"
      ],
      "requires": [
        "name",
        "email",
        "phone",
        "area_id",
        "deliver_at",
        "address_line1"
      ],
      "requireSetting": [
        {
          "table": "settings",
          "column": "online_on"
        },
        {
          "table": "settings",
          "column": "delivery_on"
        }
      ],
      "claimedBy": {
        "table": "customers",
        "column": "customer_id",
        "optional": true
      },
      "identity": {
        "table": "customers",
        "email": "email",
        "link": "customer_id",
        "fill": {
          "name": "name",
          "language": "language",
          "phone": "phone"
        }
      },
      "consent": {
        "column": "opt_in",
        "purpose": "newsletter",
        "wording": {
          "version": 1,
          "text": {
            "en-US": "Email me news and offers from {venue}\nEvery email has a link to stop them.",
            "de-DE": "Schick mir Neuigkeiten und Angebote von {venue} per E-Mail\nJede E-Mail enthält einen Link, mit dem du sie abbestellen kannst.",
            "fr-FR": "M’envoyer par e-mail les nouvelles et les offres de {venue}\nChaque e-mail contient un lien pour ne plus les recevoir.",
            "da-DK": "Send mig nyheder og tilbud fra {venue} på mail\nHver mail har et link, så du kan stoppe dem.",
            "cs-CZ": "Chci dostávat e-mailem novinky a nabídky od {venue}\nKaždý e-mail obsahuje odkaz, kterým je můžete odhlásit.",
            "ar-EG": "راسلوني بالبريد الإلكتروني بأخبار {venue} وعروضه\nكل رسالة فيها رابط لإيقاف هذه الرسائل.",
            "zh-CN": "通过邮件给我发送{venue}的消息和优惠\n每封邮件都附有停止接收的链接。",
            "zh-TW": "以電子郵件寄送{venue}的消息與優惠給我\n每封郵件都附有停止接收的連結。"
          }
        }
      },
      "textConsent": {
        "column": "texts_ok",
        "phone": "phone",
        "class": "service",
        "wording": {
          "version": 1,
          "text": {
            "en-US": "Text me when my order is ready\nOne text when it's ready to collect.\nOptional. You can stop at any time; each text tells you how.",
            "de-DE": "SMS, wenn meine Bestellung fertig ist\nEine SMS, sobald sie abholbereit ist.\nFreiwillig. Sie können jederzeit abbestellen; jede SMS sagt Ihnen, wie.",
            "fr-FR": "M’envoyer un SMS quand ma commande est prête\nUn seul SMS, quand elle est prête à retirer.\nFacultatif. Vous pouvez arrêter à tout moment ; chaque SMS vous indique comment.",
            "da-DK": "Send mig en sms, når min bestilling er klar\nÉn sms, når den er klar til afhentning.\nFrivilligt. Du kan stoppe når som helst; hver sms fortæller dig hvordan.",
            "cs-CZ": "Pošlete mi SMS, až bude objednávka hotová\nJedna SMS, až bude připravená k vyzvednutí.\nNepovinné. Odhlásit se můžete kdykoli; každá SMS vám řekne jak.",
            "ar-EG": "أرسلوا لي رسالة عندما يكون طلبي جاهزًا\nرسالة واحدة عندما يصبح جاهزًا للاستلام.\nاختياري. يمكنك الإيقاف في أي وقت، وكل رسالة توضح لك الطريقة.",
            "zh-CN": "订单备好后短信通知我\n备好可取餐时发送一条短信。\n可选。您可随时退订，每条短信都会说明退订方式。",
            "zh-TW": "餐點備妥後以簡訊通知我\n備妥可取餐時傳送一則簡訊。\n可選。您可隨時退訂，每則簡訊都會說明退訂方式。"
          }
        }
      },
      "shareLink": "link_token",
      "anonymous": {
        "perValue": {
          "columns": [
            "email"
          ],
          "n": 10
        },
        "perIpHour": 10,
        "perKeyHour": 300,
        "plainText": [
          "name",
          {
            "column": "note",
            "digits": 4,
            "max": 140
          },
          {
            "column": "door_note",
            "digits": 4,
            "max": 140
          }
        ]
      },
      "maxOpen": {
        "column": "status",
        "values": [
          "paying",
          "placed",
          "confirmed",
          "preparing",
          "ready",
          "on_way"
        ],
        "n": 3,
        "upcoming": "pickup_at"
      },
      "children": {
        "order_items": {
          "via": "order_id",
          "writable": [
            "menu_item_id",
            "qty",
            "note"
          ],
          "select": [
            "id",
            "position",
            "menu_item_id",
            "qty",
            "note",
            "name",
            "unit_price",
            "options_total",
            "unit_total",
            "line_total",
            "discount"
          ],
          "position": "position",
          "min": 1,
          "max": 20,
          "plainText": [
            {
              "column": "note",
              "digits": 4,
              "max": 80
            }
          ],
          "sumMax": {
            "column": "qty",
            "max": {
              "table": "settings",
              "column": "max_items"
            }
          },
          "children": {
            "order_item_modifiers": {
              "via": "order_item_id",
              "writable": [
                "modifier_id"
              ],
              "select": [
                "id",
                "modifier_id",
                "name",
                "price_delta"
              ],
              "max": 20,
              "agrees": [
                {
                  "column": "modifier_id",
                  "path": [
                    "group_id",
                    "item_id"
                  ],
                  "eq": {
                    "parent": "menu_item_id"
                  }
                }
              ],
              "counts": [
                {
                  "by": [
                    "modifier_id",
                    "group_id"
                  ],
                  "every": {
                    "column": "item_id",
                    "eq": {
                      "parent": "menu_item_id"
                    }
                  },
                  "min": "min",
                  "max": "max"
                }
              ]
            }
          }
        },
        "order_codes": {
          "via": "order_id",
          "writable": [
            "typed"
          ],
          "select": [
            "id",
            "typed"
          ],
          "max": 12
        },
        "payments": {
          "via": "order_id",
          "writable": [
            "card_code"
          ],
          "select": [
            "id",
            "amount",
            "card_last4"
          ],
          "max": 1
        }
      },
      "dryRun": true,
      "expect": "total",
      "clientKey": "client_key",
      "defaults": {
        "way": "delivery",
        "status": "paying"
      },
      "pay": true,
      "requirePayments": "on"
    },
    {
      "table": "customer_addresses",
      "methods": [
        "GET",
        "POST",
        "PATCH"
      ],
      "level": "verified",
      "claimedBy": {
        "table": "customers",
        "column": "customer_id"
      },
      "select": [
        "id",
        "address_line1",
        "address_line2",
        "postcode",
        "town",
        "door_note",
        "created_at"
      ],
      "writable": [
        "address_line1",
        "address_line2",
        "postcode",
        "town",
        "door_note",
        "kept"
      ],
      "writableValues": {
        "kept": [
          true,
          false
        ]
      },
      "writableWhen": {
        "kept": [
          true
        ]
      },
      "filters": [
        {
          "column": "kept",
          "op": "eq",
          "value": true
        }
      ]
    }
  ],
  "roles": [
    {
      "key": "kitchen",
      "limits": {
        "orders": {
          "writable": [
            "status",
            "cancel_code",
            "cancel_dish",
            "cancel_note",
            "paid_method",
            "rest_paid_by",
            "next_round",
            "door_asked",
            "address_line1",
            "address_line2",
            "postcode",
            "town",
            "door_note"
          ],
          "writableValues": {
            "status": [
              "placed",
              "confirmed",
              "preparing",
              "ready",
              "on_way",
              "picked_up",
              "delivered",
              "cancelled",
              "not_collected"
            ],
            "cancel_code": [
              "ran_out",
              "too_busy",
              "customer_asked",
              "other"
            ]
          },
          "creatable": [
            "name",
            "phone",
            "email",
            "note",
            "pickup_at",
            "way",
            "area_id",
            "deliver_at",
            "address_line1",
            "address_line2",
            "postcode",
            "town",
            "door_note"
          ]
        },
        "order_items": {
          "creatable": [
            "order_id",
            "position",
            "menu_item_id",
            "qty",
            "note",
            "name",
            "unit_price"
          ]
        },
        "menu_items": {
          "writable": [
            "available",
            "stock_today",
            "stock_on"
          ]
        },
        "modifiers": {
          "writable": [
            "available"
          ]
        },
        "payments": {
          "readable": [
            "id",
            "order_id",
            "method",
            "client_key",
            "card_id",
            "card_last4",
            "amount",
            "card_balance_after",
            "returned",
            "may_return",
            "refunded_elsewhere",
            "kept",
            "made_at",
            "made_by",
            "paid_at",
            "payment_ref",
            "provider"
          ],
          "creatable": [
            "order_id",
            "card_code",
            "client_key",
            "paid_at"
          ]
        },
        "messages": {
          "readable": [
            "id",
            "kind",
            "status",
            "order_id",
            "due",
            "sent_at",
            "error",
            "skip_reason",
            "text_reason"
          ]
        }
      }
    },
    {
      "key": "manager",
      "limits": {
        "orders": {
          "writable": [
            "status",
            "pickup_at",
            "way",
            "area_id",
            "deliver_at",
            "address_line1",
            "address_line2",
            "postcode",
            "town",
            "country",
            "door_note",
            "next_round",
            "name",
            "phone",
            "email",
            "note",
            "tax_rate",
            "paid_method",
            "rest_paid_by",
            "door_asked",
            "cancel_code",
            "cancel_dish",
            "cancel_note",
            "language",
            "customer_id",
            "link_token",
            "link_stopped",
            "client_key"
          ],
          "creatable": [
            "status",
            "pickup_at",
            "way",
            "area_id",
            "deliver_at",
            "address_line1",
            "address_line2",
            "postcode",
            "town",
            "country",
            "door_note",
            "next_round",
            "name",
            "phone",
            "email",
            "note",
            "tax_rate",
            "paid_method",
            "rest_paid_by",
            "door_asked",
            "cancel_code",
            "cancel_dish",
            "cancel_note",
            "language",
            "customer_id",
            "link_token",
            "link_stopped",
            "client_key",
            "told_reviews"
          ],
          "writableValues": {
            "cancel_code": [
              "ran_out",
              "too_busy",
              "customer_asked",
              "other"
            ]
          }
        },
        "order_items": {
          "creatable": [
            "order_id",
            "position",
            "menu_item_id",
            "qty",
            "note",
            "name",
            "unit_price"
          ],
          "writable": [
            "order_id",
            "position",
            "menu_item_id",
            "qty",
            "note",
            "name",
            "unit_price"
          ]
        },
        "payments": {
          "readable": [
            "id",
            "order_id",
            "method",
            "client_key",
            "card_id",
            "card_last4",
            "amount",
            "card_balance_after",
            "returned",
            "may_return",
            "refunded_elsewhere",
            "kept",
            "made_at",
            "made_by",
            "paid_at",
            "payment_ref",
            "provider"
          ],
          "creatable": [
            "order_id",
            "card_code",
            "client_key",
            "paid_at"
          ]
        },
        "payment_refunds": {
          "creatable": [
            "payment_id",
            "order_id",
            "client_key",
            "method",
            "amount",
            "reason"
          ],
          "writable": [
            "reason"
          ]
        }
      }
    }
  ],
  "producers": [
    {
      "kind": "order-confirmation",
      "link": "order_id",
      "onCreate": {
        "table": "orders",
        "where": {
          "column": "confirm_as",
          "eq": 1
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "paying",
            "cancelled"
          ],
          "reason": "no-longer-needed"
        },
        {
          "column": "online_used",
          "eq": 1,
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-confirmation-prepaid",
      "link": "order_id",
      "onCreate": {
        "table": "orders",
        "where": {
          "column": "confirm_as",
          "eq": 2
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "paying",
            "cancelled"
          ],
          "reason": "no-longer-needed"
        },
        {
          "column": "online_used",
          "eq": 1,
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-confirmation-phone",
      "link": "order_id",
      "onCreate": {
        "table": "orders",
        "where": {
          "column": "channel",
          "eq": "phone"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "way",
          "eq": "delivery",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-confirmation-paid",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "placed",
        "where": {
          "column": "confirm_as",
          "eq": 3
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "cancelled"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-confirmation",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "placed",
        "where": {
          "column": "confirm_as",
          "eq": 1
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "cancelled"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "delivery-confirmation",
      "link": "order_id",
      "onCreate": {
        "table": "orders",
        "where": {
          "column": "confirm_as",
          "eq": 4
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "paying",
            "cancelled"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "delivery-confirmation",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "placed",
        "where": {
          "column": "confirm_as",
          "eq": 4
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "cancelled"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "delivery-confirmation-phone",
      "link": "order_id",
      "onCreate": {
        "table": "orders",
        "where": {
          "column": "confirm_as",
          "eq": 5
        }
      }
    },
    {
      "kind": "order-ready",
      "link": "order_id",
      "gate": {
        "setting": {
          "table": "settings",
          "column": "ready_email_on"
        }
      },
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "ready",
        "where": {
          "column": "paid_as",
          "eq": 0
        }
      },
      "holdSeconds": 20,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "placed",
            "confirmed",
            "preparing",
            "picked_up",
            "cancelled",
            "not_collected"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-ready-prepaid",
      "link": "order_id",
      "gate": {
        "setting": {
          "table": "settings",
          "column": "ready_email_on"
        }
      },
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "ready",
        "where": {
          "column": "paid_as",
          "eq": 1
        }
      },
      "holdSeconds": 20,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "placed",
            "confirmed",
            "preparing",
            "picked_up",
            "cancelled",
            "not_collected"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-ready-paid",
      "link": "order_id",
      "gate": {
        "setting": {
          "table": "settings",
          "column": "ready_email_on"
        }
      },
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "ready",
        "where": {
          "column": "paid_as",
          "eq": 2
        }
      },
      "holdSeconds": 20,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "placed",
            "confirmed",
            "preparing",
            "picked_up",
            "cancelled",
            "not_collected"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-ready-text",
      "link": "order_id",
      "gate": {
        "setting": {
          "table": "settings",
          "column": "ready_text_on"
        }
      },
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "ready",
        "where": {
          "column": "texts_ok",
          "eq": true
        }
      },
      "holdSeconds": 20,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "placed",
            "confirmed",
            "preparing",
            "picked_up",
            "cancelled",
            "not_collected"
          ],
          "reason": "no-longer-needed"
        },
        {
          "column": "way",
          "eq": "delivery",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-cancelled-ran-out",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "cancel_code",
          "eq": "ran_out"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "online_used",
          "eq": 1,
          "reason": "no-longer-needed"
        },
        {
          "column": "way",
          "eq": "delivery",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-cancelled-too-busy",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "cancel_code",
          "eq": "too_busy"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "online_used",
          "eq": 1,
          "reason": "no-longer-needed"
        },
        {
          "column": "way",
          "eq": "delivery",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-cancelled-customer-asked",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "cancel_code",
          "eq": "customer_asked"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "online_used",
          "eq": 1,
          "reason": "no-longer-needed"
        },
        {
          "column": "way",
          "eq": "delivery",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-cancelled-closed",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "cancel_code",
          "eq": "closed"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "online_used",
          "eq": 1,
          "reason": "no-longer-needed"
        },
        {
          "column": "way",
          "eq": "delivery",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-cancelled-other",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "cancel_code",
          "eq": "other"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "online_used",
          "eq": 1,
          "reason": "no-longer-needed"
        },
        {
          "column": "way",
          "eq": "delivery",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-cancelled-by-you",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "cancel_code",
          "eq": "self"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "online_used",
          "eq": 1,
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "delivery-cancelled",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "way",
          "eq": "delivery"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "back_said",
          "eq": 1,
          "reason": "no-longer-needed"
        },
        {
          "column": "cancel_code",
          "in": [
            "self",
            "unpaid"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "delivery-not-delivered",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "not_collected",
        "where": {
          "column": "way",
          "eq": "delivery"
        }
      }
    },
    {
      "kind": "order-cancelled-paid",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "back_said",
          "eq": 1
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "cancel_code",
          "eq": "self",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-cancelled-paid-by-you",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "cancel_code",
          "eq": "self"
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "online_used",
          "eq": 0,
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "card-money-returned",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "cancelled",
        "where": {
          "column": "card_used",
          "eq": 1
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "cancel_code",
          "eq": "unpaid",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "card-money-kept",
      "link": "order_id",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "not_collected",
        "where": {
          "column": "card_used",
          "eq": 1
        }
      },
      "holdSeconds": 5,
      "dropWhen": [
        {
          "column": "way",
          "eq": "delivery",
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "order-receipt",
      "link": "order_id",
      "gate": {
        "feature": "receipts",
        "setting": {
          "table": "settings",
          "column": "receipt_email_on"
        }
      },
      "repeatBy": "picked_up_at",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "picked_up"
      },
      "holdSeconds": 20,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "ready"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "delivery-receipt",
      "link": "order_id",
      "gate": {
        "feature": "receipts",
        "setting": {
          "table": "settings",
          "column": "receipt_email_on"
        }
      },
      "repeatBy": "picked_up_at",
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "delivered"
      },
      "holdSeconds": 20,
      "dropWhen": [
        {
          "column": "status",
          "in": [
            "ready",
            "on_way"
          ],
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "enquiry-received",
      "link": "enquiry_id",
      "onCreate": {
        "table": "enquiries"
      },
      "recipient": {
        "column": "email",
        "name": "name",
        "language": "language"
      }
    },
    {
      "kind": "order-refunded",
      "link": "order_id",
      "onCreate": {
        "table": "payment_refunds",
        "via": "order_id",
        "where": {
          "column": "method",
          "eq": "online"
        }
      },
      "repeatBy": "online_refunded",
      "holdSeconds": 5
    },
    {
      "kind": "review-request",
      "link": "order_id",
      "gate": {
        "feature": "reviews",
        "setting": {
          "table": "settings",
          "column": "reviews_on"
        }
      },
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "picked_up",
        "where": {
          "column": "review_ask",
          "eq": 1
        }
      },
      "due": {
        "date": "picked_up_at",
        "days": 1,
        "at": "10:00"
      },
      "repeatBy": "picked_up_at",
      "supersede": "review",
      "dropWhen": [
        {
          "column": "review_ask",
          "eq": 0,
          "reason": "no-longer-needed"
        },
        {
          "column": "reviewed_at",
          "isNull": false,
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "review-reminder",
      "link": "order_id",
      "gate": {
        "feature": "reviews",
        "setting": {
          "table": "settings",
          "column": "reviews_on"
        }
      },
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "picked_up",
        "where": {
          "column": "review_ask",
          "eq": 1
        }
      },
      "due": {
        "date": "picked_up_at",
        "days": 5,
        "at": "10:00"
      },
      "repeatBy": "picked_up_at",
      "supersede": "review",
      "dropWhen": [
        {
          "column": "review_ask",
          "eq": 0,
          "reason": "no-longer-needed"
        },
        {
          "column": "reviewed_at",
          "isNull": false,
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "review-request",
      "link": "order_id",
      "gate": {
        "feature": "reviews",
        "setting": {
          "table": "settings",
          "column": "reviews_on"
        }
      },
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "delivered",
        "where": {
          "column": "review_ask",
          "eq": 1
        }
      },
      "due": {
        "date": "picked_up_at",
        "days": 1,
        "at": "10:00"
      },
      "repeatBy": "picked_up_at",
      "supersede": "review",
      "dropWhen": [
        {
          "column": "review_ask",
          "eq": 0,
          "reason": "no-longer-needed"
        },
        {
          "column": "reviewed_at",
          "isNull": false,
          "reason": "no-longer-needed"
        }
      ]
    },
    {
      "kind": "review-reminder",
      "link": "order_id",
      "gate": {
        "feature": "reviews",
        "setting": {
          "table": "settings",
          "column": "reviews_on"
        }
      },
      "onChange": {
        "table": "orders",
        "column": "status",
        "to": "delivered",
        "where": {
          "column": "review_ask",
          "eq": 1
        }
      },
      "due": {
        "date": "picked_up_at",
        "days": 5,
        "at": "10:00"
      },
      "repeatBy": "picked_up_at",
      "supersede": "review",
      "dropWhen": [
        {
          "column": "review_ask",
          "eq": 0,
          "reason": "no-longer-needed"
        },
        {
          "column": "reviewed_at",
          "isNull": false,
          "reason": "no-longer-needed"
        }
      ]
    }
  ],
  "kinds": {
    "order-confirmation": "ordering-order-confirmation",
    "order-confirmation-phone": "ordering-order-confirmation-phone",
    "order-ready": "ordering-order-ready",
    "order-cancelled-ran-out": "ordering-order-cancelled-ran-out",
    "order-cancelled-too-busy": "ordering-order-cancelled-too-busy",
    "order-cancelled-customer-asked": "ordering-order-cancelled-customer-asked",
    "order-cancelled-closed": "ordering-order-cancelled-closed",
    "order-cancelled-other": "ordering-order-cancelled-other",
    "order-cancelled-by-you": "ordering-order-cancelled-by-you",
    "order-receipt": "ordering-order-receipt",
    "enquiry-received": "ordering-enquiry-received",
    "order-confirmation-prepaid": "ordering-order-confirmation-prepaid",
    "order-ready-prepaid": "ordering-order-ready-prepaid",
    "card-money-returned": "ordering-card-money-returned",
    "card-money-kept": "ordering-card-money-kept",
    "order-confirmation-paid": "ordering-order-confirmation-paid",
    "order-ready-paid": "ordering-order-ready-paid",
    "order-cancelled-paid": "ordering-order-cancelled-paid",
    "order-cancelled-paid-by-you": "ordering-order-cancelled-paid-by-you",
    "order-refunded": "ordering-order-refunded",
    "review-request": "ordering-review-request",
    "review-reminder": "ordering-review-reminder",
    "delivery-confirmation": "ordering-delivery-confirmation",
    "delivery-confirmation-phone": "ordering-delivery-confirmation-phone",
    "delivery-cancelled": "ordering-delivery-cancelled",
    "delivery-not-delivered": "ordering-delivery-not-delivered",
    "delivery-receipt": "ordering-delivery-receipt",
    "order-ready-text": "ordering-order-ready-text"
  },
  "channels": {
    "order-ready-text": "sms"
  }
} as const;

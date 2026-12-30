class_name ItemData
extends RefCounted

## Complete item catalog for The Missing Lab Manual.

const ITEMS := {
	"staff_key": {
		"name": "Staff Room Key",
		"category": "Key",
		"description": "Brass key with a faded green tag marked 'STAFF ROOM — 1ST FLOOR'.",
		"color": Color(0.84, 0.67, 0.28),
		"droppable": true,
		"usable": false,
	},
	"maths_key": {
		"name": "Maths Dept. Key",
		"category": "Key",
		"description": "Heavy iron key labelled 'MATHS DEPT.'. Where the lab manual was locked.",
		"color": Color(0.75, 0.52, 0.25),
		"droppable": true,
		"usable": false,
	},
	"science_key": {
		"name": "Science Lab Key",
		"category": "Key",
		"description": "Tagged 'CHEM / PHY LAB — 1ST FLOOR'. Opens the lab supply room.",
		"color": Color(0.38, 0.72, 0.65),
		"droppable": true,
		"usable": false,
	},
	"computer_key": {
		"name": "Computer Lab Key",
		"category": "Key",
		"description": "Small silver key for the 2nd Floor Computer Laboratory.",
		"color": Color(0.62, 0.74, 0.88),
		"droppable": true,
		"usable": false,
	},
	"principal_key": {
		"name": "Principal's Office Key",
		"category": "Key",
		"description": "Red-tasselled key recovered from the Library register drawer.",
		"color": Color(0.82, 0.34, 0.30),
		"droppable": true,
		"usable": false,
	},
	"gate_key": {
		"name": "Main Gate Padlock Key",
		"category": "Key",
		"description": "Large steel padlock key for the school's front collapsible iron gate.",
		"color": Color(0.92, 0.78, 0.38),
		"droppable": true,
		"usable": false,
	},
	"maths_manual": {
		"name": "Maths Lab Manual",
		"category": "Story",
		"description": "Your missing spiral-bound Maths Lab Manual. Submit it at the Reception Drop Box.",
		"color": Color(0.26, 0.54, 0.86),
		"droppable": false,
		"usable": false,
	},
	"fuse_a": {
		"name": "Ceramic Fuse (15A)",
		"category": "Puzzle",
		"description": "An intact 15A ceramic cartridge fuse for the 2nd Floor Main Breaker Box.",
		"color": Color(0.88, 0.85, 0.76),
		"droppable": true,
		"usable": false,
	},
	"fuse_b": {
		"name": "Ceramic Fuse (30A)",
		"category": "Puzzle",
		"description": "A heavy 30A fuse pulled from the Science Lab drawer.",
		"color": Color(0.85, 0.74, 0.54),
		"droppable": true,
		"usable": false,
	},
	"screwdriver": {
		"name": "Screwdriver",
		"category": "Tool",
		"description": "Yellow-handled flathead screwdriver. Useful for loose hinges and rusted panels.",
		"color": Color(0.92, 0.76, 0.22),
		"droppable": true,
		"usable": false,
	},
	"crowbar": {
		"name": "Iron Crowbar",
		"category": "Tool",
		"description": "Short rusted crowbar from the Storage Room. Forces jammed bars and gates.",
		"color": Color(0.56, 0.42, 0.36),
		"droppable": true,
		"usable": false,
	},
	"bolt_cutters": {
		"name": "Bolt Cutters",
		"category": "Tool",
		"description": "Heavy steel cutters capable of snapping the chain on the Back Service Gate.",
		"color": Color(0.76, 0.28, 0.22),
		"droppable": true,
		"usable": false,
	},
	"battery": {
		"name": "AA Battery Pack",
		"category": "Consumable",
		"description": "Recharges your flashlight battery by 55%. Use from Inventory.",
		"color": Color(0.32, 0.76, 0.48),
		"droppable": true,
		"usable": true,
	},
	"steel_tiffin": {
		"name": "Steel Tiffin Box",
		"category": "Distraction",
		"description": "Drop with [G] to send a loud metallic clatter echoing down the corridor.",
		"color": Color(0.72, 0.77, 0.80),
		"droppable": true,
		"usable": false,
	},
}

static func get_info(item_id: String) -> Dictionary:
	if ITEMS.has(item_id):
		return ITEMS[item_id]
	return {
		"name": item_id.capitalize(),
		"category": "Item",
		"description": "A collected school item.",
		"color": Color(0.7, 0.7, 0.7),
		"droppable": true,
		"usable": false,
	}

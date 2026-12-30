# The Missing Lab Manual — Godot 4 Project

A complete, cross-platform first-person survival horror game built for **Godot 4.3+ (GL Compatibility renderer)** targeting **Windows PC (.exe)** and **Android (.apk)** hardware (including 8 GB RAM laptops and mid-range phones).

## Quick Start

1. Download and extract this project folder.
2. Open **Godot 4.3** (or newer 4.x) and click **Import**.
3. Select `project.godot` inside the extracted folder.
4. Click **Play (F5)** to launch the main menu immediately.

Everything works out of the box—procedural Indian school textures, procedural 3D horror soundscape, 3-floor school architecture, navigation mesh baking, enemy AI, dual escape routes, inventory, hiding spots, and PC/Mobile controls.

## Adding Your Teacher PNG Sprite

No 3D teacher model is included. To use your own teacher image:

1. Place your transparent PNG image inside:
   `res://assets/teacher/`
   (Default filename: `teacher.png`)
2. Open `res://resources/teacher_config.tres` in the Godot Inspector (or edit it as text) to adjust:
   - `png_filename` — filename inside `res://assets/teacher/`
   - `sprite_scale` — multiplier for character height (base 1.88 m)
   - `height_offset` — vertical offset above the floor
   - `alpha_cut_mode` — `0` = Transparent, `1` = Opaque Prepass (recommended for crisp wall occlusion), `2` = Discard (fastest on mobile)
   - `patrol_speed`, `investigate_speed`, `chase_speed`
   - `detection_distance`, `detection_fov_degrees`, `hearing_distance`
   - `distance_fade_enabled` & `distance_effect_strength`

You can also place a PNG inside `user://teacher/<filename>` or a `teacher/` folder next to the exported `.exe` to swap the image without re-exporting. If no PNG is supplied yet, the game displays a clear placeholder silhouette card and shows the exact folder path in the console and HUD notice.

## Controls

### Windows PC
- `W A S D` / Arrow Keys — Move
- `Mouse` — Look around
- `E` — Interact / Hide / Exit Hiding
- `C` — Crouch (quieter footsteps, lower visibility)
- `Shift` — Sprint (uses stamina, alerts teacher by sound)
- `F` — Toggle Flashlight
- `Tab` or `I` — Open / Close Inventory
- `G` — Drop selected item (makes noise to distract the teacher)
- `Escape` — Pause Menu

### Android Mobile
Touch controls appear automatically on touchscreens (and can be forced on/off in Settings):
- Bottom-left virtual joystick — Move
- Right half screen swipe — Look around
- Dedicated right-side buttons — Interact, Crouch, Sprint, Flashlight
- Top-right buttons — Inventory, Pause
- Adjustable sensitivity, button scale, and graphics quality in Settings.

## School Layout (3 Interconnected Floors)

- **Ground Floor (`y = 0.0 m`)**: Main Entrance & Iron Gate, Reception (Lab Manual Drop Box), Class 10-A, Class 10-B (Starting Classroom), Principal's Office (Locked), Ground Corridor, Washrooms, Main Staircase, Back Service Gate (Alternative Escape).
- **First Floor (`y = 4.2 m`)**: Maths Department (Locked — holds the Maths Lab Manual), Science Laboratory, Staff Room (Locked), Library, First Floor Corridor, Washrooms.
- **Second Floor (`y = 8.4 m`)**: Computer Laboratory (Locked — displays Main Gate keypad code once power is restored), Electrical & Storage Room (Main Breaker Panel), Class 11-A, Class 11-B, Second Floor Corridor, Washrooms.

## Two Escape Routes

### Route A — Main Gate Escape (Standard)
1. Find the **Staff Room Key** on the Reception desk.
2. Search the **Staff Room** (1st Floor) for the **Maths Dept. Key** and **Fuse #1**.
3. Unlock the **Maths Department** to recover **The Missing Maths Lab Manual** and **Science Lab Key**.
4. Retrieve **Fuse #2** inside the **Science Lab** drawer.
5. Open the **Storage Room** (2nd Floor), insert both fuses, and flip the **Main Breaker** to restore electricity.
6. Read the **4-digit Main Gate Code** from the powered **Computer Lab** monitor (or combine clues from the Library Register).
7. Grab the **Principal's Office Key** from the **Library** drawer, unlock the **Principal's Office**, and collect the **Main Gate Padlock Key**.
8. Submit the **Maths Lab Manual** at the Reception Drop Box, then unlock and enter the keypad code at the **Main Gate**.

### Route B — Back Service Gate (Alternative Escape)
1. Grab the **Screwdriver** in the **Science Lab** and **Crowbar** in the **2nd Floor Storage Room**.
2. Read the **Service Locker Note** in the **Library** to find the **3rd-digit/4-digit Locker Code**.
3. Open the **Service Locker** in the **Ground Corridor** to obtain **Bolt Cutters**.
4. Break open the rusted chain at the **Back Service Gate** (Ground Floor East Wing) using **Bolt Cutters + Crowbar**.

## Exporting to Windows (.exe) and Android (.apk)

Pre-configured presets are saved in `export_presets.cfg`.

### Windows PC (.exe)
1. In Godot: **Editor → Manage Export Templates → Download and Install**.
2. Go to **Project → Export... → Windows Desktop**.
3. Verify `export_path` is `builds/windows/TheMissingLabManual.exe`.
4. Click **Export Project** (disable Debug for a smaller release build).

### Android (.apk)
1. Install **OpenJDK 17** and **Android Studio (SDK Platform 34, Build-Tools 34.0.0, NDK)**.
2. In Godot: **Editor → Editor Settings → Export → Android**, set your Java SDK and Android SDK paths.
3. Generate or attach a debug/release keystore in **Project → Export... → Android**.
4. Click **Export Project** to build `builds/android/TheMissingLabManual.apk`.

## Folder Structure

- `scenes/` — Reusable Godot scenes (`main`, `school`, `player`, `enemy`, `objects`, `ui`)
- `scripts/` — Organized GDScript modules (`game_manager`, `player`, `enemy`, `interaction`, `inventory`, `puzzles`, `audio`, `ui`)
- `materials/` — Lightweight `StandardMaterial3D` resources for Indian school surfaces
- `resources/` — Editable `teacher_config.tres` and `game_settings.tres`
- `assets/` — Drop-in folders for `teacher/`, `audio/`, `textures/`, `models/`, and `fonts/`

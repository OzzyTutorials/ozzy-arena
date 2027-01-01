"""Eigenvectors, Matrix Powers & Markov Equilibrium Short (9:16 vertical, 1080x1920 @ 60fps).

Timing is driven directly by the audio-first manifest written by:
  D:\\Anaconda3\\envs\\manim_env\\python.exe shorts/build_eigenvectors_audio.py --phase tts

Render preview:
  D:\\Anaconda3\\envs\\manim_env\\python.exe -m manim render -r 540,960 --fps 15 shorts/eigenvectors_short.py EigenvectorsShort

Render production:
  D:\\Anaconda3\\envs\\manim_env\\python.exe -m manim render -r 1080,1920 --fps 60 shorts/eigenvectors_short.py EigenvectorsShort
"""

import json
from pathlib import Path
import numpy as np
from manim import *

# ---------------------------------------------------------------------------
# Output isolation & 9:16 vertical canvas configuration
# ---------------------------------------------------------------------------
ROOT_DIR = Path(__file__).resolve().parents[1]
MEDIA_DIR = ROOT_DIR / ".local-only" / "manim-media"
MANIFEST_PATH = MEDIA_DIR / "audio" / "eigenvectors_short" / "timing_manifest.json"

config.media_dir = str(MEDIA_DIR)
config.frame_width = 9.0
config.frame_height = 16.0
if config.pixel_width > config.pixel_height:
    config.pixel_width, config.pixel_height = config.pixel_height, config.pixel_width
config.background_color = "#000000"

# ---------------------------------------------------------------------------
# @OzzyTutorials exact palette (from src/lib/theme.ts)
# ---------------------------------------------------------------------------
OZZY_BG = "#000000"
OZZY_PANEL = "#06090F"
OZZY_CANVAS = "#03060A"
OZZY_WHITE = "#FFFFFF"
OZZY_CYAN = "#00D9FF"    # Input unit vector v
OZZY_CORAL = "#FF5C8A"   # Unlocked / off-axis Av
OZZY_GREEN = "#00FF88"   # Locked eigenpair Av = lambda v
OZZY_DIM = "#ADBED9"     # Trajectory trail & secondary labels
OZZY_MUTED = "#556070"   # Main axes
OZZY_GRID = "#0D2530"    # Subtle grid lines

UI_FONT = "Segoe UI"
MONO_FONT = "Cascadia Mono"

# ---------------------------------------------------------------------------
# 9:16 Safe-Zone Coordinates (x in [-4.5, 4.5], y in [-8.0, 8.0])
# ---------------------------------------------------------------------------
HUD_CENTER = np.array([0.0, 5.02, 0.0])
HUD_W = 7.90
HUD_H = 2.05

PLANE_CENTER = np.array([0.0, 0.08, 0.0])
PLANE_SIZE = 7.25
PLOT_HALF = 3.22

CAPTION_CENTER = np.array([0.0, -4.18, 0.0])

MAT_A = np.array([[2.0, 1.0], [1.0, 2.0]])
MAT_T = np.array([[0.8, 0.3], [0.2, 0.7]])
MAT_R = np.array([[0.0, -1.0], [1.0, 0.0]])

V1_UNIT = np.array([1.0, 1.0]) / np.sqrt(2.0)
V2_UNIT = np.array([-1.0, 1.0]) / np.sqrt(2.0)


def load_manifest() -> dict:
    if not MANIFEST_PATH.exists():
        raise FileNotFoundError(
            f"Missing timing manifest: {MANIFEST_PATH}\n"
            "Run: python shorts/build_eigenvectors_audio.py --phase tts"
        )
    return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))


def build_grid_group(half_range: float = 3.5, step: float = 1.0) -> VGroup:
    grp = VGroup()
    unit_scale = PLOT_HALF / half_range
    ticks = np.arange(-int(np.floor(half_range)), int(np.floor(half_range)) + 1, step)
    for k in ticks:
        offset = k * unit_scale
        if abs(offset) > PLOT_HALF + 1e-6:
            continue
        is_axis = abs(k) < 1e-6
        col = OZZY_MUTED if is_axis else OZZY_GRID
        sw = 2.2 if is_axis else 1.2
        op = 0.90 if is_axis else 0.95
        grp.add(
            Line(
                PLANE_CENTER + np.array([offset, -PLOT_HALF, 0.0]),
                PLANE_CENTER + np.array([offset, PLOT_HALF, 0.0]),
                color=col,
                stroke_width=sw,
                stroke_opacity=op,
            ),
            Line(
                PLANE_CENTER + np.array([-PLOT_HALF, offset, 0.0]),
                PLANE_CENTER + np.array([PLOT_HALF, offset, 0.0]),
                color=col,
                stroke_width=sw,
                stroke_opacity=op,
            ),
        )
    return grp


def build_eigenline(direction_unit: np.ndarray, color: str = OZZY_GREEN, opacity: float = 0.55) -> DashedLine:
    dx, dy = float(direction_unit[0]), float(direction_unit[1])
    t_max = PLOT_HALF / max(abs(dx), abs(dy))
    p1 = PLANE_CENTER + np.array([-dx * t_max, -dy * t_max, 0.0])
    p2 = PLANE_CENTER + np.array([dx * t_max, dy * t_max, 0.0])
    return DashedLine(
        p1,
        p2,
        dash_length=0.18,
        dashed_ratio=0.55,
        color=color,
        stroke_width=2.6,
        stroke_opacity=opacity,
    )


def make_status_pill(text: str, color: str) -> VGroup:
    lbl = Text(text, font=MONO_FONT, font_size=16, weight=BOLD, color=color)
    box = RoundedRectangle(
        width=lbl.width + 0.36,
        height=0.40,
        corner_radius=0.20,
        fill_color=color,
        fill_opacity=0.14,
        stroke_color=color,
        stroke_opacity=0.72,
        stroke_width=1.6,
    )
    lbl.move_to(box.get_center())
    return VGroup(box, lbl)


def make_caption(parts: list[tuple[str, str]]) -> VGroup:
    spans = VGroup()
    for chunk, col in parts:
        spans.add(Text(chunk, font=UI_FONT, font_size=28, weight=BOLD, color=col))
    spans.arrange(RIGHT, buff=0.14, aligned_edge=DOWN)
    if spans.width > 7.25:
        spans.scale_to_fit_width(7.25)
    bg = RoundedRectangle(
        width=spans.width + 0.48,
        height=0.74,
        corner_radius=0.22,
        fill_color="#05080D",
        fill_opacity=0.92,
        stroke_color=OZZY_CYAN,
        stroke_opacity=0.25,
        stroke_width=1.4,
    )
    spans.move_to(bg.get_center())
    return VGroup(bg, spans).move_to(CAPTION_CENTER)


def make_hud_matrix(tex_str: str, max_w: float = 2.65, max_h: float = 1.15) -> MathTex:
    m = MathTex(tex_str, color=OZZY_WHITE, font_size=34)
    if m.width > max_w:
        m.scale_to_fit_width(max_w)
    if m.height > max_h:
        m.scale_to_fit_height(max_h)
    m.move_to(np.array([-2.05, 4.62, 0.0]))
    return m


def make_glow_arrow_parts(color: str, halo_w: float = 18.0, core_w: float = 5.4, halo_op: float = 0.24):
    halo = Line(
        PLANE_CENTER,
        PLANE_CENTER + RIGHT * 0.5,
        color=color,
        stroke_width=halo_w,
        stroke_opacity=halo_op,
    )
    core = Arrow(
        PLANE_CENTER,
        PLANE_CENTER + RIGHT * 0.5,
        buff=0,
        color=color,
        stroke_width=core_w,
        tip_length=0.26,
        max_tip_length_to_length_ratio=0.35,
        max_stroke_width_to_length_ratio=12.0,
    )
    return halo, core


def update_arrow_geometry(arrow: Arrow, start: np.ndarray, end: np.ndarray, color: str):
    if float(np.linalg.norm(end - start)) < 1e-3:
        end = start + np.array([1e-3, 0.0, 0.0])
    arrow.set_color(color)
    arrow.put_start_and_end_on(start, end)
    if hasattr(arrow, "tip"):
        arrow.tip.set_color(color)


def math_to_screen(pt_2d: np.ndarray, half_range: float) -> np.ndarray:
    s = PLOT_HALF / half_range
    return PLANE_CENTER + np.array([float(pt_2d[0]) * s, float(pt_2d[1]) * s, 0.0])


def prob_to_screen(p_2d: np.ndarray) -> np.ndarray:
    origin = PLANE_CENTER + np.array([-2.32, -2.35, 0.0])
    span = 4.95
    return origin + np.array([float(p_2d[0]) * span, float(p_2d[1]) * span, 0.0])


def pulse_ring(center: np.ndarray, color: str, start_r: float = 0.08, end_r: float = 0.68, run_time: float = 0.55):
    ring = Circle(radius=start_r, color=color, stroke_width=4.0, stroke_opacity=0.95).move_to(center)
    return ring, AnimationGroup(
        ring.animate.scale(end_r / start_r).set_stroke(opacity=0.0),
        run_time=run_time,
        rate_func=rate_functions.ease_out_cubic,
    )


class EigenvectorsShort(Scene):
    def construct(self):
        manifest = load_manifest()
        beats = manifest["beats"]
        cues = manifest["sfx_cues"]

        # ------------------------------------------------------------------
        # Persistent 9:16 frame chrome (clean EIGENVECTORS header)
        # ------------------------------------------------------------------
        hud_box = RoundedRectangle(
            width=HUD_W,
            height=HUD_H,
            corner_radius=0.26,
            fill_color=OZZY_PANEL,
            fill_opacity=0.96,
            stroke_color=OZZY_CYAN,
            stroke_opacity=0.38,
            stroke_width=2.2,
        ).move_to(HUD_CENTER)

        hud_tag = Text("EIGENVECTORS", font=MONO_FONT, font_size=18, weight=BOLD, color=OZZY_CYAN)
        hud_tag.move_to(np.array([-3.62 + hud_tag.width / 2, 5.64, 0.0]))

        hud_divider = Line(
            np.array([-3.62, 5.34, 0.0]),
            np.array([3.62, 5.34, 0.0]),
            color=OZZY_CYAN,
            stroke_opacity=0.18,
            stroke_width=1.4,
        )

        plane_box = RoundedRectangle(
            width=PLANE_SIZE,
            height=PLANE_SIZE,
            corner_radius=0.26,
            fill_color=OZZY_CANVAS,
            fill_opacity=1.0,
            stroke_color=OZZY_CYAN,
            stroke_opacity=0.28,
            stroke_width=2.0,
        ).move_to(PLANE_CENTER)

        plane_grid = build_grid_group(half_range=3.5, step=1.0)
        unit_scale_init = PLOT_HALF / 3.5

        unit_circle = DashedVMobject(
            Circle(
                radius=unit_scale_init,
                color=OZZY_DIM,
                stroke_width=1.9,
                stroke_opacity=0.45,
            ).move_to(PLANE_CENTER),
            num_dashes=36,
            dashed_ratio=0.52,
        )
        origin_dot = Dot(PLANE_CENTER, radius=0.065, color=OZZY_WHITE, z_index=10)
        axis_x_lbl = MathTex("x", color=OZZY_DIM, font_size=26).move_to(
            PLANE_CENTER + np.array([PLOT_HALF - 0.16, -0.26, 0.0])
        )
        axis_y_lbl = MathTex("y", color=OZZY_DIM, font_size=26).move_to(
            PLANE_CENTER + np.array([-0.24, PLOT_HALF - 0.16, 0.0])
        )

        # ------------------------------------------------------------------
        # BEAT 1 — Cold-Open Hook & Tease (pure 1.00x pacing)
        # ------------------------------------------------------------------
        theta_tracker = ValueTracker(-25.0)
        lock_state = ValueTracker(0.0)

        hud_status = make_status_pill("NOT ALIGNED", OZZY_CORAL)
        hud_status.move_to(np.array([3.62 - hud_status.width / 2, 5.64, 0.0]))
        mat_a_tex = make_hud_matrix(r"A = \begin{bmatrix} 2 & 1 \\ 1 & 2 \end{bmatrix}")

        theta_label = MathTex(r"\theta =", color=OZZY_CYAN, font_size=34)
        theta_num = DecimalNumber(-25, num_decimal_places=0, color=OZZY_WHITE, font_size=36)
        theta_deg = MathTex(r"^\circ", color=OZZY_WHITE, font_size=32)
        theta_row = VGroup(theta_label, theta_num, theta_deg).arrange(RIGHT, buff=0.06, aligned_edge=DOWN)
        theta_deg.align_to(theta_num, UP).shift(UP * 0.04)
        theta_sub = Text("Av knocked off v's line", font=UI_FONT, font_size=19, color=OZZY_CORAL)
        hud_right_b1 = VGroup(theta_row, theta_sub).arrange(DOWN, buff=0.14).move_to(np.array([1.45, 4.62, 0.0]))

        theta_num.add_updater(
            lambda d: d.set_value(
                round(theta_tracker.get_value()) % 360
                if theta_tracker.get_value() < -180
                else round(theta_tracker.get_value())
            )
        )
        theta_deg.add_updater(
            lambda m: m.next_to(theta_num, RIGHT, buff=0.03).align_to(theta_num, UP).shift(UP * 0.03)
        )

        av_halo, av_arrow = make_glow_arrow_parts(OZZY_CORAL, halo_w=19.0, core_w=5.8, halo_op=0.25)
        v_halo, v_arrow = make_glow_arrow_parts(OZZY_CYAN, halo_w=12.0, core_w=4.8, halo_op=0.20)
        av_tip_dot = Dot(radius=0.075, color=OZZY_CORAL, z_index=9)
        v_tip_dot = Dot(radius=0.07, color=OZZY_CYAN, z_index=9)
        gap_arc = VMobject(stroke_color=OZZY_CORAL, stroke_width=3.0, stroke_opacity=0.80)
        v_ray = DashedLine(
            PLANE_CENTER, PLANE_CENTER + RIGHT,
            dash_length=0.12, dashed_ratio=0.5,
            color=OZZY_CYAN, stroke_width=1.6, stroke_opacity=0.32,
        )
        v_lbl = MathTex(r"\mathbf{v}", color=OZZY_CYAN, font_size=34, z_index=12)
        av_lbl = MathTex(r"A\mathbf{v}", color=OZZY_CORAL, font_size=34, z_index=12)

        def sync_probe_geometry(mob=None):
            deg = float(theta_tracker.get_value())
            rad = np.deg2rad(deg)
            v_math = np.array([np.cos(rad), np.sin(rad)])
            av_math = MAT_A @ v_math
            v_end = math_to_screen(v_math, 3.5)
            av_end = math_to_screen(av_math, 3.5)

            locked = lock_state.get_value() > 0.5
            av_col = OZZY_GREEN if locked else OZZY_CORAL

            v_halo.put_start_and_end_on(PLANE_CENTER, v_end)
            update_arrow_geometry(v_arrow, PLANE_CENTER, v_end, OZZY_CYAN)
            v_tip_dot.move_to(v_end)

            av_halo.set_color(av_col).set_stroke(opacity=0.34 if locked else 0.24, width=24.0 if locked else 18.0)
            av_halo.put_start_and_end_on(PLANE_CENTER, av_end)
            update_arrow_geometry(av_arrow, PLANE_CENTER, av_end, av_col)
            av_tip_dot.move_to(av_end).set_color(av_col)

            t_max = PLOT_HALF / max(abs(v_math[0]), abs(v_math[1]))
            p1 = PLANE_CENTER + np.array([-v_math[0] * t_max, -v_math[1] * t_max, 0.0])
            p2 = PLANE_CENTER + np.array([v_math[0] * t_max, v_math[1] * t_max, 0.0])
            v_ray.put_start_and_end_on(p1, p2)

            def clamp_lbl(pt: np.ndarray, pad: float = 0.42) -> np.ndarray:
                cx = np.clip(pt[0], PLANE_CENTER[0] - PLOT_HALF + pad, PLANE_CENTER[0] + PLOT_HALF - pad)
                cy = np.clip(pt[1], PLANE_CENTER[1] - PLOT_HALF + pad, PLANE_CENTER[1] + PLOT_HALF - pad)
                return np.array([cx, cy, 0.0])

            av_unit = av_math / np.linalg.norm(av_math)
            perp_v = np.array([-v_math[1], v_math[0]])
            v_lbl.move_to(clamp_lbl(v_end + np.array([perp_v[0] * 0.44 - v_math[0] * 0.08, perp_v[1] * 0.44 - v_math[1] * 0.08, 0.0])))
            av_lbl.set_color(av_col).move_to(clamp_lbl(av_end + np.array([av_unit[0] * 0.38 - perp_v[0] * 0.14, av_unit[1] * 0.38 - perp_v[1] * 0.14, 0.0])))

            ang_v = float(np.arctan2(v_math[1], v_math[0]))
            ang_av = float(np.arctan2(av_math[1], av_math[0]))
            diff = ((ang_av - ang_v + np.pi) % (2 * np.pi)) - np.pi
            if abs(diff) < 0.03 or locked:
                gap_arc.set_stroke(opacity=0.0)
                gap_arc.set_points_as_corners([PLANE_CENTER, PLANE_CENTER])
            else:
                arc_r = 0.62
                samples = np.linspace(ang_v, ang_v + diff, 20)
                pts = [PLANE_CENTER + np.array([arc_r * np.cos(a), arc_r * np.sin(a), 0.0]) for a in samples]
                gap_arc.set_points_smoothly(pts)
                gap_arc.set_stroke(color=OZZY_CORAL, width=3.0, opacity=0.82)

        sync_probe_geometry()
        probe_driver = Mobject()
        probe_driver.add_updater(lambda m: sync_probe_geometry())

        cap = make_caption([
            ("Multiply", OZZY_WHITE),
            ("ANY vector", OZZY_CYAN),
            ("— knocked off its line", OZZY_WHITE),
        ])

        self.add(
            hud_box, hud_tag, hud_divider, hud_status, mat_a_tex, hud_right_b1,
            plane_box, plane_grid, axis_x_lbl, axis_y_lbl, unit_circle,
            v_ray, gap_arc,
            av_halo, av_arrow, av_tip_dot,
            v_halo, v_arrow, v_tip_dot,
            origin_dot, v_lbl, av_lbl,
            probe_driver, cap,
        )

        # b1_hook: sweep -25° -> +35°
        d_b1 = float(beats["b1_hook"]["slot_dur_s"])
        self.play(
            theta_tracker.animate.set_value(35.0),
            run_time=d_b1,
            rate_func=rate_functions.ease_in_out_sine,
        )

        # b1_tease: tease gap narrowing 35° -> 12° -> 38°
        d_t = float(beats["b1_tease"]["slot_dur_s"])
        t1 = round(d_t * 0.48, 3)
        t2 = round(d_t - t1, 3)
        cap_b1b = make_caption([
            ("Stretched", OZZY_CORAL),
            ("AND rotated…", OZZY_WHITE),
            ("ALMOST", OZZY_GREEN),
            ("any vector", OZZY_WHITE),
        ])
        self.play(
            FadeTransform(cap, cap_b1b),
            theta_tracker.animate.set_value(12.0),
            run_time=t1,
            rate_func=rate_functions.ease_in_out_sine,
        )
        cap = cap_b1b
        self.play(
            theta_tracker.animate.set_value(38.0),
            run_time=t2,
            rate_func=rate_functions.ease_in_out_sine,
        )

        # ------------------------------------------------------------------
        # BEAT 2 — The Two Neon-Green Eigen-Locks & Av = λv
        # ------------------------------------------------------------------
        # b2_lock1: 0.90s glide into 45° lock -> snap -> hold
        d_l1 = float(beats["b2_lock1"]["slot_dur_s"])
        self.play(
            theta_tracker.animate.set_value(45.0),
            run_time=0.90,
            rate_func=rate_functions.ease_out_cubic,
        )

        lock_state.set_value(1.0)
        sync_probe_geometry()

        eigenline_1 = build_eigenline(V1_UNIT, OZZY_GREEN, opacity=0.58)
        tip_45 = math_to_screen(MAT_A @ V1_UNIT, 3.5)
        ring1, ring1_anim = pulse_ring(tip_45, OZZY_GREEN, start_r=0.10, end_r=0.82, run_time=0.50)

        hud_status_l1 = make_status_pill("45° LOCK · λ₁ = 3", OZZY_GREEN)
        hud_status_l1.move_to(np.array([3.62 - hud_status_l1.width / 2, 5.64, 0.0]))
        hud_right_l1 = VGroup(
            MathTex(r"\theta = 45^\circ,\ \lambda_1 = 3", color=OZZY_GREEN, font_size=34),
            Text("Av stretches 3× along v", font=UI_FONT, font_size=19, color=OZZY_WHITE),
        ).arrange(DOWN, buff=0.14).move_to(np.array([1.45, 4.62, 0.0]))
        cap_l1 = make_caption([
            ("45° LOCK!", OZZY_GREEN),
            ("Av stretches", OZZY_WHITE),
            ("3×", OZZY_GREEN),
            ("along v", OZZY_CYAN),
        ])

        self.add(ring1)
        self.play(
            hud_box.animate.set_stroke(color=OZZY_GREEN, opacity=0.75, width=2.8),
            plane_box.animate.set_stroke(color=OZZY_GREEN, opacity=0.52),
            FadeTransform(hud_status, hud_status_l1),
            FadeTransform(hud_right_b1, hud_right_l1),
            Create(eigenline_1),
            FadeTransform(cap, cap_l1),
            ring1_anim,
            run_time=0.50,
        )
        self.remove(ring1)
        hud_status = hud_status_l1
        cap = cap_l1
        self.wait(max(0.05, d_l1 - 1.40))

        # b2_lock2: 1.20s unlock & sweep into 135° lock -> snap -> hold
        d_l2 = float(beats["b2_lock2"]["slot_dur_s"])
        lock_state.set_value(0.0)
        sync_probe_geometry()

        hud_status_sweep2 = make_status_pill("SWEEPING…", OZZY_CORAL)
        hud_status_sweep2.move_to(np.array([3.62 - hud_status_sweep2.width / 2, 5.64, 0.0]))
        self.play(
            hud_box.animate.set_stroke(color=OZZY_CYAN, opacity=0.38, width=2.2),
            plane_box.animate.set_stroke(color=OZZY_CYAN, opacity=0.28),
            FadeTransform(hud_status, hud_status_sweep2),
            eigenline_1.animate.set_stroke(opacity=0.22),
            theta_tracker.animate.set_value(135.0),
            run_time=1.20,
            rate_func=rate_functions.ease_in_out_cubic,
        )
        hud_status = hud_status_sweep2

        lock_state.set_value(1.0)
        sync_probe_geometry()

        eigenline_2 = build_eigenline(V2_UNIT, OZZY_GREEN, opacity=0.58)
        tip_135 = math_to_screen(MAT_A @ V2_UNIT, 3.5)
        ring2, ring2_anim = pulse_ring(tip_135, OZZY_GREEN, start_r=0.10, end_r=0.72, run_time=0.50)

        hud_status_l2 = make_status_pill("135° LOCK · λ₂ = 1", OZZY_GREEN)
        hud_status_l2.move_to(np.array([3.62 - hud_status_l2.width / 2, 5.64, 0.0]))
        hud_right_l2 = VGroup(
            MathTex(r"\theta = 135^\circ,\ \lambda_2 = 1", color=OZZY_GREEN, font_size=34),
            Text("Length stays 1× (unchanged)", font=UI_FONT, font_size=19, color=OZZY_WHITE),
        ).arrange(DOWN, buff=0.14).move_to(np.array([1.45, 4.62, 0.0]))
        cap_l2 = make_caption([
            ("135° LOCK!", OZZY_GREEN),
            ("Length stays", OZZY_WHITE),
            ("1×", OZZY_CYAN),
            ("(unchanged)", OZZY_DIM),
        ])

        self.add(ring2)
        self.play(
            hud_box.animate.set_stroke(color=OZZY_GREEN, opacity=0.75, width=2.8),
            plane_box.animate.set_stroke(color=OZZY_GREEN, opacity=0.52),
            FadeTransform(hud_status, hud_status_l2),
            FadeTransform(hud_right_l1, hud_right_l2),
            Create(eigenline_2),
            FadeTransform(cap, cap_l2),
            ring2_anim,
            run_time=0.50,
        )
        self.remove(ring2)
        hud_status = hud_status_l2
        cap = cap_l2
        self.wait(max(0.05, d_l2 - 1.70))

        # b2_def: Dual perpendicular green axes + Av = lambda v
        d_def = float(beats["b2_def"]["slot_dur_s"])
        v1_tag = MathTex(r"\mathbf{v}_1\ (\lambda_1 = 3)", color=OZZY_GREEN, font_size=28)
        v1_tag.move_to(PLANE_CENTER + np.array([2.25, 0.96, 0.0]))
        v2_tag = MathTex(r"\mathbf{v}_2\ (\lambda_2 = 1)", color=OZZY_GREEN, font_size=28)
        v2_tag.move_to(PLANE_CENTER + np.array([-2.25, 0.96, 0.0]))

        hud_status_eq = make_status_pill("EIGENPAIRS", OZZY_GREEN)
        hud_status_eq.move_to(np.array([3.62 - hud_status_eq.width / 2, 5.64, 0.0]))
        hud_right_eq = VGroup(
            MathTex(r"A\mathbf{v} = \lambda\mathbf{v}", color=OZZY_GREEN, font_size=46),
            Text("Unbendable axes & stretch", font=UI_FONT, font_size=18, color=OZZY_DIM),
        ).arrange(DOWN, buff=0.10).move_to(np.array([1.45, 4.62, 0.0]))
        cap_eq = make_caption([
            ("Eigenvectors", OZZY_GREEN),
            ("& Eigenvalues:", OZZY_WHITE),
            ("Av = λv", OZZY_CYAN),
        ])

        self.play(
            eigenline_1.animate.set_stroke(opacity=0.68, width=3.2),
            eigenline_2.animate.set_stroke(opacity=0.68, width=3.2),
            FadeIn(v1_tag, scale=0.9),
            FadeIn(v2_tag, scale=0.9),
            FadeTransform(hud_status, hud_status_eq),
            FadeTransform(hud_right_l2, hud_right_eq),
            FadeTransform(cap, cap_eq),
            run_time=0.60,
        )
        hud_status = hud_status_eq
        cap = cap_eq
        self.wait(max(0.05, d_def - 0.60))

        # ------------------------------------------------------------------
        # BEAT 3 — Matrix Powers A^k v
        # ------------------------------------------------------------------
        probe_driver.clear_updaters()
        self.remove(probe_driver)

        d_split = float(beats["b3_split"]["slot_dur_s"])
        v0_115 = np.array([np.cos(np.deg2rad(115.0)), np.sin(np.deg2rad(115.0))])
        c1 = float(np.dot(v0_115, V1_UNIT))
        c2 = float(np.dot(v0_115, V2_UNIT))

        p_v0 = math_to_screen(v0_115, 3.5)
        p_c1 = math_to_screen(c1 * V1_UNIT, 3.5)
        p_c2 = math_to_screen(c2 * V2_UNIT, 3.5)

        v0_arrow = Arrow(PLANE_CENTER, p_v0, buff=0, color=OZZY_CYAN, stroke_width=5.4, tip_length=0.25)
        v0_dot = Dot(p_v0, radius=0.075, color=OZZY_CYAN, z_index=10)
        v0_lbl = MathTex(r"\mathbf{v}", color=OZZY_CYAN, font_size=32).move_to(p_v0 + np.array([-0.26, 0.28, 0.0]))

        proj_to_v1 = DashedLine(p_v0, p_c1, dash_length=0.10, color=OZZY_GREEN, stroke_width=2.2, stroke_opacity=0.80)
        proj_to_v2 = DashedLine(p_v0, p_c2, dash_length=0.10, color=OZZY_DIM, stroke_width=2.2, stroke_opacity=0.80)
        comp_v1_arrow = Arrow(PLANE_CENTER, p_c1, buff=0, color=OZZY_GREEN, stroke_width=4.6, tip_length=0.20, max_tip_length_to_length_ratio=0.45)
        comp_v2_arrow = Arrow(PLANE_CENTER, p_c2, buff=0, color=OZZY_DIM, stroke_width=4.6, tip_length=0.20)

        hud_status_pow = make_status_pill("MATRIX POWERS", OZZY_CYAN)
        hud_status_pow.move_to(np.array([3.62 - hud_status_pow.width / 2, 5.64, 0.0]))
        hud_right_pow = VGroup(
            MathTex(r"A^k\mathbf{v} = c_1(3^k)\mathbf{v}_1 + c_2(1^k)\mathbf{v}_2", color=OZZY_WHITE, font_size=26),
            Text("k = 0  ·  θ = 115.0°", font=MONO_FONT, font_size=18, color=OZZY_CYAN),
        ).arrange(DOWN, buff=0.16).move_to(np.array([1.45, 4.62, 0.0]))
        cap_pow1 = make_caption([
            ("Split", OZZY_WHITE),
            ("ANY vector", OZZY_CYAN),
            ("along those hidden axes", OZZY_GREEN),
        ])

        self.play(
            FadeOut(av_halo), FadeOut(av_arrow), FadeOut(av_tip_dot), FadeOut(av_lbl),
            FadeOut(v_halo), FadeOut(v_arrow), FadeOut(v_tip_dot), FadeOut(v_lbl),
            FadeOut(v_ray), FadeOut(gap_arc),
            hud_box.animate.set_stroke(color=OZZY_CYAN, opacity=0.42, width=2.2),
            plane_box.animate.set_stroke(color=OZZY_CYAN, opacity=0.30),
            FadeTransform(hud_status, hud_status_pow),
            FadeTransform(hud_right_eq, hud_right_pow),
            FadeTransform(cap, cap_pow1),
            GrowArrow(v0_arrow), FadeIn(v0_dot), FadeIn(v0_lbl),
            run_time=0.80,
        )
        hud_status = hud_status_pow
        hud_right = hud_right_pow
        cap = cap_pow1

        c1_note = MathTex(r"c_1\mathbf{v}_1", color=OZZY_GREEN, font_size=25).move_to(p_c1 + np.array([0.42, -0.22, 0.0]))
        c2_note = MathTex(r"c_2\mathbf{v}_2", color=OZZY_DIM, font_size=25).move_to(p_c2 + np.array([-0.50, -0.18, 0.0]))

        self.play(
            Create(proj_to_v1), Create(proj_to_v2),
            GrowArrow(comp_v1_arrow), GrowArrow(comp_v2_arrow),
            FadeIn(c1_note), FadeIn(c2_note),
            run_time=1.40,
        )
        self.wait(max(0.05, d_split - 2.20))

        # b3_powers: Exact manifest-driven k=1..4 zoom-out
        b3p_start = float(beats["b3_powers"]["start_s"])
        b3p_end = float(beats["b3_powers"]["end_s"])
        p_times = [float(x) for x in cues["power_steps_s"]]
        p_lock_s = float(cues["power_lock_s"])

        powers_math = [v0_115]
        for _ in range(4):
            powers_math.append(MAT_A @ powers_math[-1])
        half_ranges = [3.5, 3.5, 3.85, 10.6, 30.8]

        scale_tracker = ValueTracker(3.5)
        scale_badge = RoundedRectangle(
            width=1.65, height=0.40, corner_radius=0.12,
            fill_color=OZZY_PANEL, fill_opacity=0.88,
            stroke_color=OZZY_DIM, stroke_opacity=0.35, stroke_width=1.2,
        ).move_to(PLANE_CENTER + np.array([-PLOT_HALF + 0.90, PLOT_HALF - 0.32, 0.0]))
        scale_lbl_pre = Text("view ±", font=MONO_FONT, font_size=15, color=OZZY_DIM)
        scale_lbl_num = DecimalNumber(3.5, num_decimal_places=1, color=OZZY_WHITE, font_size=20)
        scale_lbl_grp = VGroup(scale_lbl_pre, scale_lbl_num).arrange(RIGHT, buff=0.05).move_to(scale_badge.get_center())
        scale_lbl_num.add_updater(lambda d: d.set_value(scale_tracker.get_value()))

        main_axes_only = VGroup(
            Line(PLANE_CENTER + np.array([-PLOT_HALF, 0.0, 0.0]), PLANE_CENTER + np.array([PLOT_HALF, 0.0, 0.0]), color=OZZY_MUTED, stroke_width=2.0),
            Line(PLANE_CENTER + np.array([0.0, -PLOT_HALF, 0.0]), PLANE_CENTER + np.array([0.0, PLOT_HALF, 0.0]), color=OZZY_MUTED, stroke_width=2.0),
        )

        active_k = ValueTracker(0.0)
        traj_dots = VGroup(*[Dot(radius=0.075, color=OZZY_DIM if i < 4 else OZZY_GREEN, z_index=10) for i in range(5)])
        traj_line = VMobject(stroke_color=OZZY_DIM, stroke_width=3.2, stroke_opacity=0.78)
        pow_halo, pow_arrow = make_glow_arrow_parts(OZZY_GREEN, halo_w=16.0, core_w=5.0, halo_op=0.22)
        pow_lbl = MathTex(r"A^k\mathbf{v}", color=OZZY_GREEN, font_size=30, z_index=12)

        def sync_power_scene(mob=None):
            hr = float(scale_tracker.get_value())
            kf = float(active_k.get_value())
            idx_lo = int(np.floor(kf))
            idx_hi = min(4, idx_lo + 1)
            frac = kf - idx_lo
            cur_math = (1.0 - frac) * powers_math[idx_lo] + frac * powers_math[idx_hi]
            cur_screen = math_to_screen(cur_math, hr)

            pow_halo.put_start_and_end_on(PLANE_CENTER, cur_screen)
            update_arrow_geometry(pow_arrow, PLANE_CENTER, cur_screen, OZZY_CYAN if kf < 0.1 else OZZY_GREEN)
            cur_dir = cur_math / max(1e-6, float(np.linalg.norm(cur_math)))
            lbl_pt = cur_screen + np.array([cur_dir[0] * 0.24 - cur_dir[1] * 0.34, cur_dir[1] * 0.24 + cur_dir[0] * 0.34, 0.0])
            lbl_pt[0] = np.clip(lbl_pt[0], PLANE_CENTER[0] - PLOT_HALF + 0.45, PLANE_CENTER[0] + PLOT_HALF - 0.45)
            lbl_pt[1] = np.clip(lbl_pt[1], PLANE_CENTER[1] - PLOT_HALF + 0.45, PLANE_CENTER[1] + PLOT_HALF - 0.45)
            pow_lbl.move_to(lbl_pt)

            pts_poly = []
            for i in range(5):
                sp = math_to_screen(powers_math[i], hr)
                if i <= idx_lo:
                    traj_dots[i].move_to(sp).set_opacity(1.0)
                    pts_poly.append(sp)
                elif i == idx_hi and frac > 0.01:
                    traj_dots[i].move_to(cur_screen).set_opacity(0.0)
                    pts_poly.append(cur_screen)
                else:
                    traj_dots[i].set_opacity(0.0)
            if len(pts_poly) >= 2:
                traj_line.set_points_as_corners(pts_poly)
                traj_line.set_stroke(opacity=0.82)
            else:
                traj_line.set_points_as_corners([PLANE_CENTER, PLANE_CENTER])
                traj_line.set_stroke(opacity=0.0)

        pow_driver = Mobject()
        sync_power_scene()
        pow_driver.add_updater(lambda m: sync_power_scene())

        cap_pow_flat = make_caption([("Along λ = 1,", OZZY_DIM), ("nothing grows", OZZY_WHITE)])
        self.add(main_axes_only, traj_line, traj_dots, pow_halo, pow_arrow, pow_lbl, pow_driver)
        self.remove(v0_arrow, v0_dot, v0_lbl)
        self.play(
            FadeOut(proj_to_v1), FadeOut(proj_to_v2),
            FadeOut(comp_v1_arrow), FadeOut(comp_v2_arrow),
            FadeOut(c1_note), FadeOut(c2_note),
            FadeIn(scale_badge), FadeIn(scale_lbl_grp),
            FadeTransform(cap, cap_pow_flat),
            run_time=0.40,
        )
        cap = cap_pow_flat
        lead_wait = max(0.05, (p_times[0] - b3p_start) - 0.40)
        self.wait(lead_wait)

        step_specs = [
            (1, r"k = 1 \ \cdot \ 3^1 = 3 \ \cdot \ 87.5^\circ", None),
            (2, r"k = 2 \ \cdot \ 3^2 = 9 \ \cdot \ 62.0^\circ", None),
            (3, r"k = 3 \ \cdot \ 3^3 = 27 \ \cdot \ 50.8^\circ",
             [("λ = 3 EXPLODES:", OZZY_GREEN), ("3 → 9 → 27 → 81", OZZY_WHITE)]),
            (4, r"k = 4 \ \cdot \ 3^4 = 81 \ \cdot \ 46.9^\circ",
             [("Every path bends onto", OZZY_WHITE), ("45°", OZZY_GREEN)]),
        ]

        for idx, (k_val, readout_tex, new_cap_parts) in enumerate(step_specs):
            next_slot_s = p_times[idx + 1] if idx < 3 else p_lock_s
            slot_len = max(0.60, next_slot_s - p_times[idx])
            anim_t = min(1.20, slot_len * 0.68)
            wait_t = max(0.05, slot_len - anim_t)

            next_right = VGroup(
                MathTex(r"A^k\mathbf{v} = c_1(3^k)\mathbf{v}_1 + c_2(1^k)\mathbf{v}_2", color=OZZY_WHITE, font_size=26),
                MathTex(readout_tex, color=OZZY_GREEN if k_val >= 3 else OZZY_CYAN, font_size=26),
            ).arrange(DOWN, buff=0.16).move_to(np.array([1.45, 4.62, 0.0]))

            anims = [
                active_k.animate.set_value(float(k_val)),
                scale_tracker.animate.set_value(half_ranges[k_val]),
                FadeTransform(hud_right, next_right),
            ]
            if k_val == 3:
                anims.extend([
                    plane_grid.animate.set_stroke(opacity=0.22),
                    unit_circle.animate.set_stroke(opacity=0.12),
                    v2_tag.animate.set_opacity(0.35),
                ])
            if new_cap_parts is not None:
                next_cap = make_caption(new_cap_parts)
                anims.append(FadeTransform(cap, next_cap))
                cap = next_cap
            self.play(*anims, run_time=anim_t, rate_func=rate_functions.ease_in_out_cubic)
            hud_right = next_right
            self.wait(wait_t)

        ring_pow, ring_pow_anim = pulse_ring(
            math_to_screen(powers_math[4], half_ranges[4]),
            OZZY_GREEN, start_r=0.10, end_r=0.65, run_time=0.55,
        )
        self.add(ring_pow)
        self.play(ring_pow_anim, run_time=0.55)
        self.remove(ring_pow)
        self.wait(max(0.05, (b3p_end - p_lock_s) - 0.55))

        pow_driver.clear_updaters()
        self.remove(pow_driver)
        scale_lbl_num.clear_updaters()

        # ------------------------------------------------------------------
        # BEAT 4 — Real-World Payoff: λ = 1 Markov & Google PageRank
        # ------------------------------------------------------------------
        d_mki = float(beats["b4_markov_intro"]["slot_dur_s"])
        old_plane_content = VGroup(
            plane_grid, main_axes_only, axis_x_lbl, axis_y_lbl, unit_circle,
            eigenline_1, eigenline_2, v1_tag, v2_tag,
            traj_line, traj_dots, pow_halo, pow_arrow, pow_lbl,
            scale_badge, scale_lbl_grp, origin_dot,
        )

        mk_origin = prob_to_screen(np.array([0.0, 0.0]))
        mk_x_end = prob_to_screen(np.array([1.08, 0.0]))
        mk_y_end = prob_to_screen(np.array([0.0, 1.08]))
        mk_grid = VGroup()
        for t_val in [0.2, 0.4, 0.6, 0.8, 1.0]:
            mk_grid.add(
                Line(prob_to_screen(np.array([t_val, 0.0])), prob_to_screen(np.array([t_val, 1.04])), color=OZZY_GRID, stroke_width=1.4),
                Line(prob_to_screen(np.array([0.0, t_val])), prob_to_screen(np.array([1.04, t_val])), color=OZZY_GRID, stroke_width=1.4),
            )
        mk_axes = VGroup(
            Arrow(mk_origin, mk_x_end, buff=0, color=OZZY_MUTED, stroke_width=2.6, tip_length=0.20),
            Arrow(mk_origin, mk_y_end, buff=0, color=OZZY_MUTED, stroke_width=2.6, tip_length=0.20),
        )
        mk_x_lbl = Text("State A", font=MONO_FONT, font_size=18, color=OZZY_DIM).move_to(prob_to_screen(np.array([0.52, -0.14])))
        mk_y_lbl = Text("State B", font=MONO_FONT, font_size=18, color=OZZY_DIM).rotate(PI / 2).move_to(prob_to_screen(np.array([-0.15, 0.52])))
        mk_ticks = VGroup(
            Text("0", font=MONO_FONT, font_size=15, color=OZZY_DIM).move_to(prob_to_screen(np.array([-0.06, -0.07]))),
            Text("1.0", font=MONO_FONT, font_size=15, color=OZZY_DIM).move_to(prob_to_screen(np.array([1.00, -0.08]))),
            Text("1.0", font=MONO_FONT, font_size=15, color=OZZY_DIM).move_to(prob_to_screen(np.array([-0.09, 1.00]))),
        )

        p_10 = prob_to_screen(np.array([1.0, 0.0]))
        p_01 = prob_to_screen(np.array([0.0, 1.0]))
        pi_pt = np.array([0.60, 0.40])
        p_pi = prob_to_screen(pi_pt)
        p_pi_ext = prob_to_screen(np.array([0.96, 0.64]))

        simplex_line = Line(p_10, p_01, color=OZZY_WHITE, stroke_width=3.2, stroke_opacity=0.68)
        simplex_lbl = MathTex(r"p_A + p_B = 1", color=OZZY_DIM, font_size=24).rotate(-PI / 4).move_to(prob_to_screen(np.array([0.24, 0.84])))
        eigenray_mk = DashedLine(mk_origin, p_pi_ext, dash_length=0.16, dashed_ratio=0.56, color=OZZY_GREEN, stroke_width=3.0, stroke_opacity=0.72)
        pi_vec_arrow = Arrow(mk_origin, p_pi, buff=0, color=OZZY_GREEN, stroke_width=5.0, tip_length=0.22)
        pi_target_ring = Circle(radius=0.19, color=OZZY_GREEN, stroke_width=2.8, stroke_opacity=0.85).move_to(p_pi)
        pi_dot_lbl = MathTex(r"\boldsymbol{\pi} = (0.6,\ 0.4)", color=OZZY_GREEN, font_size=24)
        pi_dot_lbl_bg = RoundedRectangle(
            width=pi_dot_lbl.width + 0.20, height=pi_dot_lbl.height + 0.14, corner_radius=0.10,
            fill_color=OZZY_CANVAS, fill_opacity=0.88, stroke_width=0,
        )
        pi_dot_grp = VGroup(pi_dot_lbl_bg, pi_dot_lbl).move_to(prob_to_screen(np.array([0.49, 0.15])))

        mat_t_tex = make_hud_matrix(r"T = \begin{bmatrix} 0.8 & 0.3 \\ 0.2 & 0.7 \end{bmatrix}")
        hud_status_mk = make_status_pill("MARKOV CHAIN", OZZY_GREEN)
        hud_status_mk.move_to(np.array([3.62 - hud_status_mk.width / 2, 5.64, 0.0]))
        hud_right_mk = VGroup(
            MathTex(r"\lambda_1 = 1,\quad \lambda_2 = 0.5", color=OZZY_GREEN, font_size=32),
            MathTex(r"\text{Error shrinks as } 0.5^k \to 0", color=OZZY_WHITE, font_size=23),
        ).arrange(DOWN, buff=0.14).move_to(np.array([1.45, 4.62, 0.0]))
        cap_mk1 = make_caption([
            ("Markov Matrix", OZZY_GREEN),
            ("(λ = 1, 0.5)", OZZY_CYAN),
            ("— start ANYWHERE", OZZY_WHITE),
        ])

        self.play(
            FadeOut(old_plane_content),
            hud_box.animate.set_stroke(color=OZZY_GREEN, opacity=0.55, width=2.4),
            plane_box.animate.set_stroke(color=OZZY_GREEN, opacity=0.38),
            FadeTransform(mat_a_tex, mat_t_tex),
            FadeTransform(hud_status, hud_status_mk),
            FadeTransform(hud_right, hud_right_mk),
            FadeTransform(cap, cap_mk1),
            FadeIn(mk_grid), FadeIn(mk_axes), FadeIn(mk_x_lbl), FadeIn(mk_y_lbl), FadeIn(mk_ticks),
            run_time=0.90,
        )
        hud_status = hud_status_mk
        hud_right = hud_right_mk
        cap = cap_mk1

        self.play(
            Create(simplex_line), FadeIn(simplex_lbl),
            Create(eigenray_mk), GrowArrow(pi_vec_arrow), Create(pi_target_ring), FadeIn(pi_dot_grp),
            run_time=0.80,
        )

        starts = [np.array([1.0, 0.0]), np.array([0.5, 0.5]), np.array([0.0, 1.0])]
        start_colors = [OZZY_CYAN, OZZY_WHITE, OZZY_CORAL]
        start_dots = VGroup(*[Dot(prob_to_screen(s), radius=0.115, color=c, z_index=12) for s, c in zip(starts, start_colors)])
        start_halos = VGroup(*[Circle(radius=0.18, color=c, stroke_width=2.0, stroke_opacity=0.45).move_to(prob_to_screen(s)) for s, c in zip(starts, start_colors)])
        start_tags = VGroup(
            Text("100% A", font=MONO_FONT, font_size=14, color=OZZY_CYAN).move_to(prob_to_screen(np.array([0.96, 0.08]))),
            Text("50/50", font=MONO_FONT, font_size=14, color=OZZY_WHITE).move_to(prob_to_screen(np.array([0.59, 0.56]))),
            Text("100% B", font=MONO_FONT, font_size=14, color=OZZY_CORAL).move_to(prob_to_screen(np.array([0.14, 1.00]))),
        )
        self.play(FadeIn(start_dots, scale=0.6), FadeIn(start_halos, scale=0.6), FadeIn(start_tags), run_time=0.60)
        self.wait(max(0.05, d_mki - 2.30))

        # b4_markov_steps: 6 discrete steps aligned to manifest markov_ticks_s
        b4st_start = float(beats["b4_markov_steps"]["start_s"])
        b4st_end = float(beats["b4_markov_steps"]["end_s"])
        mk_times = [float(x) for x in cues["markov_ticks_s"]]

        cap_mk2 = make_caption([
            ("Error halves each step →", OZZY_CYAN),
            ("60 / 40", OZZY_GREEN),
        ])
        self.play(FadeTransform(cap, cap_mk2), run_time=0.35)
        cap = cap_mk2

        states = [s.copy() for s in starts]
        trails = VGroup()
        self.add(trails)
        step_badge = RoundedRectangle(
            width=1.55, height=0.44, corner_radius=0.12,
            fill_color=OZZY_PANEL, fill_opacity=0.90,
            stroke_color=OZZY_CYAN, stroke_opacity=0.38, stroke_width=1.4,
        ).move_to(PLANE_CENTER + np.array([2.25, 2.75, 0.0]))
        step_pre = Text("step k =", font=MONO_FONT, font_size=15, color=OZZY_DIM)
        step_num = DecimalNumber(0, num_decimal_places=0, color=OZZY_GREEN, font_size=22)
        step_grp = VGroup(step_pre, step_num).arrange(RIGHT, buff=0.06).move_to(step_badge.get_center())
        self.add(step_badge, step_grp)
        self.wait(max(0.05, (mk_times[0] - b4st_start) - 0.35))

        for step_idx in range(1, 7):
            next_mk = mk_times[step_idx] if step_idx < 6 else b4st_end
            slot_len = max(0.50, next_mk - mk_times[step_idx - 1])
            anim_t = min(0.68, slot_len * 0.72)
            wait_t = max(0.05, slot_len - anim_t)

            for st, col in zip(states, start_colors):
                trails.add(Dot(prob_to_screen(st), radius=0.048, color=col, fill_opacity=0.42, z_index=7))
            states = [MAT_T @ st for st in states]
            step_anims = []
            for d, h, st in zip(start_dots, start_halos, states):
                target = prob_to_screen(st)
                step_anims.append(d.animate.move_to(target))
                step_anims.append(h.animate.move_to(target))
            if step_idx == 1:
                step_anims.append(FadeOut(start_tags))
            self.play(*step_anims, step_num.animate.set_value(step_idx), run_time=anim_t, rate_func=rate_functions.ease_in_out_cubic)
            self.wait(wait_t)

        # b4_pagerank: Green convergence flash + Google PageRank card
        d_pr = float(beats["b4_pagerank"]["slot_dur_s"])
        pi_ring_fx, pi_ring_anim = pulse_ring(p_pi, OZZY_GREEN, start_r=0.14, end_r=1.05, run_time=0.70)

        hud_status_pr = make_status_pill("STEADY STATE", OZZY_GREEN)
        hud_status_pr.move_to(np.array([3.62 - hud_status_pr.width / 2, 5.64, 0.0]))
        hud_right_pr = VGroup(
            MathTex(r"T\boldsymbol{\pi} = 1\cdot\boldsymbol{\pi}", color=OZZY_GREEN, font_size=36),
            MathTex(r"\boldsymbol{\pi} = [60\%,\ 40\%]^\top", color=OZZY_WHITE, font_size=26),
        ).arrange(DOWN, buff=0.12).move_to(np.array([1.45, 4.62, 0.0]))

        pr_card_inner = VGroup(
            MathTex(r"T\boldsymbol{\pi} = 1\cdot\boldsymbol{\pi}", color=OZZY_GREEN, font_size=30),
            MathTex(r"\boldsymbol{\pi} = [60\%,\ 40\%]^\top", color=OZZY_WHITE, font_size=26),
            Text("Steady State · Google PageRank", font=UI_FONT, font_size=16, color=OZZY_CYAN),
        ).arrange(DOWN, buff=0.14)
        pr_card_box = RoundedRectangle(
            width=pr_card_inner.width + 0.46,
            height=pr_card_inner.height + 0.34,
            corner_radius=0.18,
            fill_color=OZZY_PANEL,
            fill_opacity=0.95,
            stroke_color=OZZY_GREEN,
            stroke_opacity=0.80,
            stroke_width=2.0,
        )
        pr_card_inner.move_to(pr_card_box.get_center())
        pr_card = VGroup(pr_card_box, pr_card_inner).move_to(np.array([1.12, 2.05, 0.0]))

        cap_mk3 = make_caption([
            ("That λ = 1 eigenvector IS", OZZY_WHITE),
            ("PageRank", OZZY_GREEN),
        ])

        self.add(pi_ring_fx)
        self.play(
            FadeTransform(hud_status, hud_status_pr),
            FadeTransform(hud_right, hud_right_pr),
            FadeTransform(cap, cap_mk3),
            FadeOut(step_badge), FadeOut(step_grp),
            FadeIn(pr_card, shift=UP * 0.12),
            start_dots.animate.set_color(OZZY_GREEN),
            start_halos.animate.set_stroke(color=OZZY_GREEN, opacity=0.80),
            pi_ring_anim,
            run_time=0.70,
        )
        self.remove(pi_ring_fx)
        hud_status = hud_status_pr
        hud_right = hud_right_pr
        cap = cap_mk3

        self.play(pi_target_ring.animate.scale(1.38).set_stroke(opacity=0.35), run_time=1.2)
        self.play(pi_target_ring.animate.scale(1 / 1.38).set_stroke(opacity=0.95), run_time=1.2)
        self.wait(max(0.05, d_pr - 3.10))

        # ------------------------------------------------------------------
        # BEAT 5 — Quick Check: 90° Rotation Twist & Seamless 2-Turn Loop
        # ------------------------------------------------------------------
        d_b5 = float(beats["b5_twist"]["slot_dur_s"])
        half_b5 = round(d_b5 * 0.50, 3)
        rem_b5 = round(d_b5 - half_b5, 3)

        theta_num.clear_updaters()
        theta_deg.clear_updaters()
        keep_chrome = {hud_box, hud_tag, hud_divider, plane_box}
        for mob in list(self.mobjects):
            if mob not in keep_chrome:
                mob.clear_updaters()
                self.remove(mob)

        r_grid = build_grid_group(half_range=3.5, step=1.0)
        r_circle = DashedVMobject(
            Circle(radius=unit_scale_init, color=OZZY_DIM, stroke_width=1.9, stroke_opacity=0.45).move_to(PLANE_CENTER),
            num_dashes=36,
            dashed_ratio=0.52,
        )
        r_ax_x = MathTex("x", color=OZZY_DIM, font_size=26).move_to(PLANE_CENTER + np.array([PLOT_HALF - 0.16, -0.26, 0.0]))
        r_ax_y = MathTex("y", color=OZZY_DIM, font_size=26).move_to(PLANE_CENTER + np.array([-0.24, PLOT_HALF - 0.16, 0.0]))
        r_origin = Dot(PLANE_CENTER, radius=0.065, color=OZZY_WHITE, z_index=10)

        hud_box.set_stroke(color=OZZY_CORAL, opacity=0.72, width=2.5)
        plane_box.set_stroke(color=OZZY_CORAL, opacity=0.45, width=2.0)

        hud_status_rot = make_status_pill("NO REAL LOCK", OZZY_CORAL)
        hud_status_rot.move_to(np.array([3.62 - hud_status_rot.width / 2, 5.64, 0.0]))
        mat_r_tex = make_hud_matrix(r"R_{90^\circ} = \begin{bmatrix} 0 & -1 \\ 1 & 0 \end{bmatrix}")
        hud_right_rot = VGroup(
            MathTex(r"90^\circ\text{ gap} \ \cdot \ \lambda =\ ???", color=OZZY_CORAL, font_size=32),
            Text("Never aligns on the plane", font=UI_FONT, font_size=18, color=OZZY_DIM),
        ).arrange(DOWN, buff=0.14).move_to(np.array([1.45, 4.62, 0.0]))

        cap_rot1 = make_caption([
            ("Quick check:", OZZY_CYAN),
            ("90° rotation on EVERY vector", OZZY_CORAL),
        ])
        cap_rot2 = make_caption([
            ("Where did the eigenvectors go?", OZZY_WHITE),
            ("Drop it below!", OZZY_GREEN),
        ])

        rot_tracker = ValueTracker(-25.0)
        rv_halo, rv_arrow = make_glow_arrow_parts(OZZY_CYAN, halo_w=12.0, core_w=5.0, halo_op=0.22)
        rav_halo, rav_arrow = make_glow_arrow_parts(OZZY_CORAL, halo_w=20.0, core_w=5.6, halo_op=0.26)
        rv_dot = Dot(radius=0.075, color=OZZY_CYAN, z_index=10)
        rav_dot = Dot(radius=0.075, color=OZZY_CORAL, z_index=10)
        rv_lbl = MathTex(r"\mathbf{v}", color=OZZY_CYAN, font_size=34, z_index=12)
        rav_lbl = MathTex(r"R\mathbf{v}", color=OZZY_CORAL, font_size=34, z_index=12)
        right_elbow = VMobject(stroke_color=OZZY_CORAL, stroke_width=2.8, stroke_opacity=0.88)
        rot_display_r = 1.65 * unit_scale_init

        def sync_rot_scene(mob=None):
            rad = np.deg2rad(float(rot_tracker.get_value()))
            u = np.array([np.cos(rad), np.sin(rad), 0.0])
            w = np.array([-np.sin(rad), np.cos(rad), 0.0])
            p_u = PLANE_CENTER + u * rot_display_r
            p_w = PLANE_CENTER + w * rot_display_r

            rv_halo.put_start_and_end_on(PLANE_CENTER, p_u)
            update_arrow_geometry(rv_arrow, PLANE_CENTER, p_u, OZZY_CYAN)
            rv_dot.move_to(p_u)
            rv_lbl.move_to(PLANE_CENTER + u * (rot_display_r + 0.36))

            rav_halo.put_start_and_end_on(PLANE_CENTER, p_w)
            update_arrow_geometry(rav_arrow, PLANE_CENTER, p_w, OZZY_CORAL)
            rav_dot.move_to(p_w)
            rav_lbl.move_to(PLANE_CENTER + w * (rot_display_r + 0.40))

            el = 0.32
            right_elbow.set_points_as_corners([
                PLANE_CENTER + u * el,
                PLANE_CENTER + (u + w) * el,
                PLANE_CENTER + w * el,
            ])

        sync_rot_scene()
        rot_driver = Mobject()
        rot_driver.add_updater(lambda m: sync_rot_scene())
        # Prevent Manim 0.19 Cairo static_image caching on externally updated mobjects
        for dyn in (right_elbow, rv_halo, rv_arrow, rav_halo, rav_arrow, rv_dot, rav_dot, rv_lbl, rav_lbl):
            dyn.add_updater(lambda _: None)

        self.add(
            r_grid, r_circle, r_ax_x, r_ax_y,
            hud_status_rot, mat_r_tex, hud_right_rot, cap_rot1,
            rot_driver,
            right_elbow,
            rav_halo, rav_arrow, rav_dot,
            rv_halo, rv_arrow, rv_dot,
            r_origin, rv_lbl, rav_lbl,
        )

        # Two continuous 360° linear turns (-25° -> 335° -> 695° == -25°) for seamless loop
        self.play(rot_tracker.animate.set_value(335.0), run_time=half_b5, rate_func=linear)
        swap_t = min(0.45, rem_b5 * 0.25)
        mid_ang = 335.0 + 360.0 * (swap_t / rem_b5)
        self.play(
            rot_tracker.animate.set_value(mid_ang),
            FadeTransform(cap_rot1, cap_rot2),
            run_time=swap_t,
            rate_func=linear,
        )
        self.play(
            rot_tracker.animate.set_value(695.0),
            run_time=rem_b5 - swap_t,
            rate_func=linear,
        )
        rot_driver.clear_updaters()
        for dyn in (right_elbow, rv_halo, rv_arrow, rav_halo, rav_arrow, rv_dot, rav_dot, rv_lbl, rav_lbl):
            dyn.clear_updaters()

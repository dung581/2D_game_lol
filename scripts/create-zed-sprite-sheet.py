from pathlib import Path

import argparse

from PIL import Image


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = PROJECT_ROOT / "public" / "assets" / "zed-animation" / "zed-sprite-sheet.png"
OUTPUT = PROJECT_ROOT / "public" / "assets" / "zed-animation" / "zed-sprite-sheet-packed.png"
IDLE_SOURCE = PROJECT_ROOT / "public" / "assets" / "zed-animation" / "zed-idle.png"

COLUMN_LINES = (26, 193, 360, 522, 672, 840, 1007)
ROW_RANGES = {
    "idle": (24, 151),
    "run": (171, 298),
    "attack": (317, 444),
    "q": (463, 590),
    "e": (610, 737),
}
FRAME_SIZE = 180
FRAME_COUNT = 6
IDLE_X_LINES = (0, 237, 455, 672, 891, 1104, 1344)
IDLE_Y = (255, 520)
COMMON_NATIVE_BODY_HEIGHT = 108


def remove_edges_and_label_top(image: Image.Image) -> Image.Image:
    width, height = image.size
    return image.crop((3, 13, width - 3, height - 3))


def find_feet_midpoint(image: Image.Image) -> tuple[float, float]:
    alpha = image.getchannel("A")
    pixels = alpha.load()
    width, height = image.size
    opaque = [
        (x, y)
        for y in range(max(0, height - 24), height)
        for x in range(width)
        if pixels[x, y] > 24
    ]
    if not opaque:
        bbox = alpha.getbbox()
        if bbox is None:
            return (width / 2, height)
        return ((bbox[0] + bbox[2]) / 2, bbox[3])

    xs = [x for x, _ in opaque]
    lowest = max(y for _, y in opaque)
    bottom_xs = [x for x, y in opaque if y >= lowest - 8]
    if not bottom_xs:
        bottom_xs = xs

    bottom_xs.sort()
    runs: list[list[int]] = []
    for x in bottom_xs:
        if not runs or x > runs[-1][-1] + 1:
            runs.append([x])
        else:
            runs[-1].append(x)

    if len(runs) >= 2:
        largest = sorted(runs, key=len, reverse=True)[:2]
        foot_centers = [(run[0] + run[-1]) / 2 for run in largest]
        foot_midpoint = (foot_centers[0] + foot_centers[1]) / 2
    else:
        foot_midpoint = (min(bottom_xs) + max(bottom_xs)) / 2

    return (foot_midpoint, lowest + 1)


def create_packed_sheet(source: Image.Image) -> Image.Image:
    sheet = Image.new("RGBA", (FRAME_SIZE * FRAME_COUNT, FRAME_SIZE * len(ROW_RANGES)), (0, 0, 0, 0))
    for row_index, (row_name, (top, bottom)) in enumerate(ROW_RANGES.items()):
        for column_index in range(FRAME_COUNT):
            left = COLUMN_LINES[column_index]
            right = COLUMN_LINES[column_index + 1]
            frame = source.crop((left, top, right, bottom)).convert("RGBA")
            frame = remove_edges_and_label_top(frame)
            pivot_x, pivot_y = find_feet_midpoint(frame)
            target_x = FRAME_SIZE // 2 - pivot_x
            target_y = FRAME_SIZE - 3 - pivot_y
            sheet.alpha_composite(frame, (round(target_x + column_index * FRAME_SIZE), round(target_y + row_index * FRAME_SIZE)))
    return sheet


def replace_idle_row(packed: Image.Image, idle_source: Image.Image) -> Image.Image:
    frames = []
    heights = []
    packed.paste((0, 0, 0, 0), (0, 0, FRAME_SIZE * FRAME_COUNT, FRAME_SIZE))

    for column_index in range(FRAME_COUNT):
        frame = idle_source.crop((
            IDLE_X_LINES[column_index],
            IDLE_Y[0],
            IDLE_X_LINES[column_index + 1],
            IDLE_Y[1],
        )).convert("RGBA")
        alpha = frame.getchannel("A")
        bbox = alpha.getbbox()
        if bbox is not None:
            heights.append(bbox[3] - bbox[1])
        frames.append(frame)

    if not heights:
        raise ValueError("Idle source contains no opaque pixels in the requested crop.")

    heights.sort()
    median_height = heights[len(heights) // 2]
    common_scale = COMMON_NATIVE_BODY_HEIGHT / median_height

    for column_index, frame in enumerate(frames):
        if common_scale != 1:
            frame = frame.resize(
                (max(1, round(frame.width * common_scale)), max(1, round(frame.height * common_scale))),
                Image.Resampling.NEAREST,
            )

        pivot_x, pivot_y = find_feet_midpoint(frame)
        target_x = round(FRAME_SIZE // 2 - pivot_x)
        target_y = FRAME_SIZE - 3 - round(pivot_y)
        packed.alpha_composite(frame, (target_x + column_index * FRAME_SIZE, target_y))

    return packed


def main() -> None:
    parser = argparse.ArgumentParser(description="Create the packed Zed sprite sheet.")
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--idle-source", type=Path, default=IDLE_SOURCE)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()

    source_path = args.source if args.source.is_absolute() else PROJECT_ROOT / args.source
    output_path = args.output if args.output.is_absolute() else PROJECT_ROOT / args.output

    if not source_path.exists():
        raise FileNotFoundError(
            f"Missing source asset: {source_path}. "
            "Keep zed-original.png unchanged and place it at that path."
        )

    source = Image.open(source_path).convert("RGBA")
    packed = create_packed_sheet(source)
    idle_source_path = args.idle_source if args.idle_source.is_absolute() else PROJECT_ROOT / args.idle_source
    if idle_source_path.exists():
        idle_source = Image.open(idle_source_path).convert("RGBA")
        replace_idle_row(packed, idle_source)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    packed.save(output_path)
    print(f"Created {output_path} ({packed.width}x{packed.height})")


if __name__ == "__main__":
    main()

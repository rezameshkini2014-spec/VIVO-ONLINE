"""YES Image Engine Gradio inference app for Hugging Face ZeroGPU."""

import os
import re
from typing import Optional

import spaces
import gradio as gr
import torch
from diffusers import DiffusionPipeline

MODEL_ID = os.getenv("YES_IMAGE_MODEL_ID", "segmind/tiny-sd")
DEVICE = "cuda"
IMAGE_SIZE = 512
MAX_PROMPT_LENGTH = 1200

STYLE_PREFIXES = {
    "natural": "natural composition, balanced lighting, ",
    "illustration": "clean digital illustration, expressive shapes, ",
    "digital-art": "polished digital artwork, refined details, ",
    "photographic": "photographic style, realistic lighting, ",
}

pipe = DiffusionPipeline.from_pretrained(
    MODEL_ID,
    torch_dtype=torch.float16,
    use_safetensors=True,
)
pipe.to(DEVICE)


def validate_prompt(prompt: str) -> str:
    """Validate a user prompt before it reaches the image model."""
    cleaned = re.sub(r"\\s+", " ", (prompt or "")).strip()
    if len(cleaned) < 3:
        raise gr.Error("توضیح تصویر خیلی کوتاه است.")
    if len(cleaned) > MAX_PROMPT_LENGTH:
        raise gr.Error("توضیح تصویر بیش از حد طولانی است.")
    return cleaned


@spaces.GPU(duration=90)
def generate_image(prompt: str, style: str = "natural", seed: Optional[int] = None):
    """Generate one 512x512 image from a text prompt."""
    cleaned = validate_prompt(prompt)
    final_prompt = STYLE_PREFIXES.get(style, STYLE_PREFIXES["natural"]) + cleaned
    generator = None
    if seed is not None and int(seed) >= 0:
        generator = torch.Generator(device=DEVICE).manual_seed(int(seed))
    result = pipe(
        prompt=final_prompt,
        width=IMAGE_SIZE,
        height=IMAGE_SIZE,
        num_inference_steps=20,
        generator=generator,
    )
    return result.images[0]


with gr.Blocks(title="YES Image Engine") as demo:
    gr.Markdown("# YES Image Engine\nموتور آزمایشی تولید تصویر YES · وضوح ۵۱۲×۵۱۲")
    with gr.Row():
        with gr.Column():
            prompt_input = gr.Textbox(
                label="توضیح تصویر",
                placeholder="توضیح تصویر را بنویسید...",
                lines=5,
                max_lines=8,
                max_length=MAX_PROMPT_LENGTH,
                rtl=True,
            )
            style_input = gr.Dropdown(
                choices=[
                    ("طبیعی", "natural"),
                    ("تصویرسازی", "illustration"),
                    ("هنر دیجیتال", "digital-art"),
                    ("واقع‌گرایانه", "photographic"),
                ],
                value="natural",
                label="سبک",
            )
            seed_input = gr.Number(label="Seed اختیاری", value=-1, precision=0)
            generate_button = gr.Button("تولید یک تصویر", variant="primary")
        output_image = gr.Image(label="خروجی", type="pil", height=512)

    generate_button.click(
        fn=generate_image,
        inputs=[prompt_input, style_input, seed_input],
        outputs=output_image,
        api_name="generate",
        concurrency_limit=1,
    )

demo.queue(default_concurrency_limit=1, max_size=8)
demo.launch()

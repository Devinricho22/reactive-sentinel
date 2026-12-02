from PIL import Image, ImageDraw, ImageFont
import os

FD = "/usr/share/fonts/truetype/dejavu/"
def F(name, size): return ImageFont.truetype(FD + name, size)
BOLD, REG, MONO = "DejaVuSans-Bold.ttf", "DejaVuSans.ttf", "DejaVuSansMono.ttf"
BG, PANEL, LINE = (7,8,13), (16,19,29), (35,40,66)
TXT, MUT, GRN, RED, ORG, PUR = (232,235,244), (139,148,167), (46,230,168), (255,71,87), (255,165,2), (153,69,255)
W, H = 1920, 1080
os.makedirs("frames", exist_ok=True)

def base():
    img = Image.new("RGB", (W, H), BG); return img, ImageDraw.Draw(img)
def center(d, y, text, font, fill):
    w = d.textlength(text, font=font); d.text(((W - w) / 2, y), text, font=font, fill=fill)
def card(d, x, y, w, h, outline=LINE):
    d.rounded_rectangle([x, y, x + w, y + h], 18, fill=PANEL, outline=outline, width=2)

# 1 — title
img, d = base()
center(d, 360, "REACTIVE SENTINEL", F(BOLD, 118), GRN)
center(d, 520, "An autonomous on-chain guardian agent", F(REG, 46), TXT)
center(d, 620, "The vault that watches itself", F(REG, 36), MUT)
center(d, 760, "Reactive Omni Buildathon  ·  Reactive Meets AI track", F(REG, 32), MUT)
img.save("frames/f1.png")

# 2 — problem
img, d = base()
center(d, 110, "Vault drains happen in blocks, not hours", F(BOLD, 58), TXT)
rows = [("Human monitoring", "Too slow — by the time anyone wakes up, the vault is empty.", RED),
        ("Keeper bots", "Centralized servers. They crash, get rate-limited, get shut down.", ORG),
        ("Reactive Sentinel", "Watcher, decision and response — all on-chain, always awake.", GRN)]
y = 300
for t, s, c in rows:
    card(d, 210, y, 1500, 170)
    d.text((250, y + 30), t, font=F(BOLD, 40), fill=c)
    d.text((250, y + 95), s, font=F(REG, 31), fill=TXT)
    y += 220
img.save("frames/f2.png")

# 3 — architecture
img, d = base()
center(d, 110, "How it works", F(BOLD, 62), TXT)
boxes = [("SentinelVault", "Ethereum Sepolia", "Holds test ETH", "emits Activity events", GRN),
         ("SentinelReactive", "Reactive Lasna", "Subscribes via the", "system contract; scores", PUR),
         ("SentinelGuard", "Ethereum Sepolia", "Callback: pause the", "vault + record alert", ORG)]
for i, (t, chain, l1, l2, c) in enumerate(boxes):
    x = 90 + i * 610
    card(d, x, 320, 520, 330, outline=c)
    d.text((x + 32, 350), t, font=F(BOLD, 36), fill=c)
    d.text((x + 32, 405), chain, font=F(REG, 28), fill=MUT)
    d.text((x + 32, 480), l1, font=F(REG, 30), fill=TXT)
    d.text((x + 32, 525), l2, font=F(REG, 30), fill=TXT)
    if i < 2: d.text((x + 535, 450), ">", font=F(BOLD, 52), fill=MUT)
center(d, 730, "System contract 0x0000…fffFfF  ·  Sepolia callback proxy 0xc9f3…0D7bDA", F(MONO, 30), MUT)
center(d, 790, "Built on the official reactive-lib: AbstractReactive + AbstractCallback", F(REG, 30), MUT)
img.save("frames/f3.png")

# 4 — risk model
img, d = base()
center(d, 110, "The risk model — public and on-chain", F(BOLD, 58), TXT)
lines = [("SIZE SCORE", "amount x 100 / (vault balance after + amount)", GRN),
         ("VELOCITY BONUS", "+15 if the same actor withdrew within 50 blocks", ORG),
         ("DECISION", "score >= 50  ->  cross-chain CALLBACK", RED),
         ("DEPOSITS", "observed and counted — never alerted", MUT)]
y = 300
for t, s, c in lines:
    card(d, 210, y, 1500, 130)
    d.text((250, y + 22), t, font=F(BOLD, 32), fill=c)
    d.text((250, y + 72), s, font=F(REG, 31), fill=TXT)
    y += 165
img.save("frames/f4.png")

# 5 — verified run, part 1
img, d = base()
center(d, 110, "Verified end-to-end — the quiet events", F(BOLD, 54), TXT)
rows = [("Subscription recorded", "Sepolia origin · SentinelVault · Activity topic 0x288e…6f02", GRN),
        ("Deposit 1.0 ETH", "Observed by the agent — no alert, by design", GRN),
        ("Withdrawal 0.05 ETH", "Score 5 / 100 — below threshold, ignored", GRN)]
y = 300
for t, s, c in rows:
    card(d, 210, y, 1500, 160)
    d.text((250, y + 28), t, font=F(BOLD, 38), fill=TXT)
    d.text((250, y + 88), s, font=F(REG, 30), fill=MUT)
    d.text((1620, y + 45), "PASS", font=F(BOLD, 34), fill=c)
    y += 205
center(d, 950, "Local network run — full transcript in the repo (demo/transcript.txt)", F(REG, 28), MUT)
img.save("frames/f5.png")

# 6 — the alert
img, d = base()
tw = d.textlength("78", font=F(BOLD, 150)); d.text((240, 150), "78", font=F(BOLD, 150), fill=RED)
d.text((480, 185), "risk score — 0.6 ETH withdrawal", font=F(BOLD, 44), fill=TXT)
d.text((480, 250), "63 size + 15 velocity — threshold is 50", font=F(REG, 32), fill=MUT)
rows = [("Callback emitted by the agent", "target: SentinelGuard · gas limit 1,000,000"),
        ("Alert stored on-chain", "actor 0xf39F…2266 · amount 0.6 ETH · score 78"),
        ("Vault PAUSED itself", "every further withdrawal reverts"),
        ("Proxy fee collected via IPayer.pay()", "the AbstractPayer leg of the flow")]
y = 420
for t, s in rows:
    card(d, 210, y, 1500, 120)
    d.text((250, y + 20), t, font=F(BOLD, 33), fill=TXT)
    d.text((250, y + 68), s, font=F(REG, 28), fill=MUT)
    d.text((1620, y + 38), "PASS", font=F(BOLD, 32), fill=GRN)
    y += 150
center(d, 1050 - 60, "24 / 24 checks passed", F(BOLD, 34), GRN)
img.save("frames/f6.png")

# 7 — closing
img, d = base()
center(d, 330, "The vault that watches itself.", F(BOLD, 66), TXT)
center(d, 470, "Full loop verified end-to-end on a local network", F(REG, 38), GRN)
center(d, 540, "Live testnet deploy scripts finished — pending faucet funding", F(REG, 32), MUT)
center(d, 680, "Code + transcript:  github.com/Devinricho22/reactive-sentinel", F(REG, 36), GRN)
center(d, 750, "Reactive Sentinel — Reactive Omni Buildathon", F(REG, 30), MUT)
img.save("frames/f7.png")
print("7 frames rendered")

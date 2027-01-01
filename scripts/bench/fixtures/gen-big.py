"""gen-big.py <dest>: the 20,000-file folder (500 dirs x 20 .py + 20 .md), fixed seed."""
import os
import random
import sys

random.seed(1)
root = sys.argv[1]
words = "alpha beta gamma delta epsilon zeta theta kappa lambda sigma omega render index buffer stream token parser widget server client cache memory".split()
n = 0
for a in range(20):
    for b in range(25):
        d = os.path.join(root, f"pkg{a:02d}", f"mod{b:02d}")
        os.makedirs(d, exist_ok=True)
        for c in range(40):
            n += 1
            if c % 2:
                body = "\n".join(f"def fn_{a}_{b}_{c}_{i}(x):\n    return x + {i}  # " + " ".join(random.choices(words, k=8)) for i in range(15))
                open(os.path.join(d, f"file{c:02d}.py"), "w").write(body)
            else:
                body = f"# Note {a}/{b}/{c}\n\n" + "\n\n".join(" ".join(random.choices(words, k=40)) for _ in range(6))
                open(os.path.join(d, f"note{c:02d}.md"), "w").write(body)
print(n)

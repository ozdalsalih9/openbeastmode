"""Run from the project root with the renderer dependencies: python tests/motion_check.py."""

import sys
from pathlib import Path
from unittest.mock import patch

import numpy as np

sys.path.insert(0, str(Path("scripts").resolve()))
import motion as m  # noqa: E402


def check_skeleton():
    """Geometry tolerances for this rig in metres, not human ROM recommendations."""
    poses = []

    def capture(p, u, legs, arms, side=m.Z, look=None, spine=None, shoulderLift=0):
        base = p + u * 0.515 if spine is None else p + spine * 0.18 + u * 0.335
        pair = []
        for sign in (-1, 1):
            shoulder = base + side * sign * 0.185 + shoulderLift
            hip = p + (side if spine is None else m.Z) * sign * 0.093
            elbow, wrist, _ = arms[sign]
            knee, ankle, toe, _ = legs[sign]
            pair.append((shoulder, elbow, wrist, hip, knee, ankle, toe, p, base))
        poses.append(pair)

    def length(v):
        return np.linalg.norm(v, axis=-1)

    def angle(a, b):
        dot = (a * b).sum(axis=-1) / (length(a) * length(b))
        return np.degrees(np.arccos(np.clip(dot, -1, 1)))

    with (
        patch.object(m, "person", capture),
        patch.object(m, "volume", lambda *a, **kw: None),
    ):
        for key in m.IDs + m.cardio:
            poses.clear()
            for frame in range(97):
                m.scene(key, frame / 96)
            frames = np.asarray(poses)
            assert frames.shape == (97, 2, 9, 3) and np.isfinite(frames).all(), key
            assert np.allclose(frames[0], frames[-1], atol=0.005), (key, "cycle seam")
            shoulder, elbow, wrist, hip, knee, ankle, toe, p, base = frames.transpose(
                2, 0, 1, 3
            )
            thigh, shin = knee - hip, ankle - knee
            upper, fore = elbow - shoulder, wrist - elbow
            for segment, nominal, tol in (
                (thigh, 0.439, 0.032),
                (shin, 0.438, 0.032),
                (upper, 0.311, 0.027),
                (fore, 0.312, 0.029),
            ):
                assert np.max(abs(length(segment) - nominal)) < tol, (key, "stretch")
            assert angle(thigh, shin).max() < 145, (key, "knee fold")
            assert angle(upper, fore).max() < 145, (key, "elbow fold")
            assert abs(angle(shin, toe) - 90).max() < 49, (key, "ankle alignment")
            assert angle(shin[1:], shin[:-1]).max() < 18, (key, "knee flip")
            assert angle(upper[1:], upper[:-1]).max() < 20, (key, "elbow flip")
            assert elbow[:, :, 1].min() > 0.03 and knee[:, :, 1].min() > 0.034, (
                key,
                "floor penetration",
            )
            assert length(elbow[:, 0] - elbow[:, 1]).min() > 0.086, (
                key,
                "elbow collision",
            )
            trunk = base - p
            along = np.clip(
                ((elbow - p) * trunk).sum(axis=-1) / length(trunk) ** 2, 0, 1
            )
            assert length(elbow - p - trunk * along[..., None]).min() > 0.126, (
                key,
                "elbow through torso",
            )
    print("Joint bounds and cycle transitions checked at 97 poses per exercise.")


def check_hands():
    # Run the equipment, wrist and hand solvers, skipping only the mesh uploads.
    original = m.hand
    samples = {-1: [], 1: []}

    def observe(w, e, palm, sign, side):
        root, thumb = original(w, e, palm, sign, side)
        samples[sign].append((root, thumb))
        return root, thumb

    def skip(*args, **kwargs):
        pass

    moves = m.IDs + m.cardio
    with (
        patch.object(m, "volume", skip),
        patch.object(m, "limb", skip),
        patch.object(m, "hand", observe),
    ):
        for key in moves:
            for sequence in samples.values():
                sequence.clear()
            for frame in range(49):
                m.scene(key, frame / 48)
            for sign, sequence in samples.items():
                pose = np.asarray(sequence)
                assert pose.shape == (49, 2, 3) and np.isfinite(pose).all(), (key, sign)
                roots, thumbs = pose[:, 0], pose[:, 1]
                assert np.allclose(np.linalg.norm(thumbs, axis=1), 1, atol=1e-4), (
                    key,
                    sign,
                )
                # A change of more than ~49 degrees per sample flags a grip flip.
                continuity = np.sum(thumbs[1:] * thumbs[:-1], axis=1)
                assert continuity.min() > 0.66, (key, sign, continuity.argmin())
                if key in ("push", "incline", "knees", "highPlank"):
                    assert np.allclose(roots, roots[0], atol=0.001), (
                        key,
                        "sliding palm",
                    )
                    assert np.all(thumbs[:, 2] * sign < -0.95), (
                        key,
                        "thumb should face inward",
                    )
                if key == "dbBiceps":
                    assert thumbs[0, 0] > 0.85 and sign * thumbs[24, 2] > 0.95, (
                        key,
                        "supination",
                    )
                if key in ("proneY", "scaption"):
                    assert thumbs[24, 1] > 0.97, (key, "thumb up")
                if key in (
                    "barBench",
                    "pullup",
                    "slide",
                    "wall",
                    "narrowPull",
                    "oneLat",
                ) and not (key == "oneLat" and sign < 0):
                    assert np.all(thumbs[:, 2] * sign < -0.95), (key, "overhand grip")
    print(f"{len(moves)} exercises checked for wrist and thumb continuity.")


if __name__ == "__main__":
    check_skeleton()
    check_hands()

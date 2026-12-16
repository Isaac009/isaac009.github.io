"""Sample the first square in the course's drive2 recording for the web preview."""
import json
import math
import sys
from pathlib import Path

import rosbag2_py
from rclpy.serialization import deserialize_message
from turtlesim.msg import Pose


def sample(recording):
    reader = rosbag2_py.SequentialReader()
    reader.open_uri(str(recording))
    reader.set_filter(rosbag2_py.StorageFilter(topics=['/turtle1/pose']))
    poses = []
    while reader.has_next():
        _, data, stamp = reader.read_next()
        pose = deserialize_message(data, Pose)
        poses.append((stamp, round(pose.x, 2), round(pose.y, 2),
                      round(math.degrees(pose.theta))))
    # Nearest pose every 100 ms, from 10 s through 34 s after the first pose.
    samples = []
    for tick in range(100, 341):
        target = poses[0][0] + tick * 100_000_000
        stamp, *point = min(poses, key=lambda item: abs(item[0] - target))
        if abs(stamp - target) > 50_000_000:
            raise ValueError(f'No sample near {tick / 10} seconds')
        samples.append(point)
    return samples


if __name__ == '__main__':
    root = Path(__file__).resolve().parent
    bag = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'workspace/bags/drive2'
    (root / 'assets/drive2.json').write_text(json.dumps(sample(bag)) + '\n')

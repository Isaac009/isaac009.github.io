"""Plots the turtle's path from one or more bags: python3 plot_bags.py drive replay"""
import sys

import matplotlib.pyplot as plt
import rosbag2_py
from rclpy.serialization import deserialize_message
from turtlesim.msg import Pose


def read_path(bag):
    """Return the x and y positions stored in a bag's /turtle1/pose topic."""
    reader = rosbag2_py.SequentialReader()
    reader.open_uri(bag)
    reader.set_filter(rosbag2_py.StorageFilter(topics=['/turtle1/pose']))
    xs, ys = [], []
    while reader.has_next():
        topic, data, stamp = reader.read_next()      # data is raw bytes
        pose = deserialize_message(data, Pose)       # bytes -> Pose message
        xs.append(pose.x)
        ys.append(pose.y)
    return xs, ys


for bag in sys.argv[1:]:
    xs, ys = read_path(bag)
    print(f'{bag}: {len(xs)} poses, ended at ({xs[-1]:.2f}, {ys[-1]:.2f})')
    plt.plot(xs, ys, label=bag)

plt.axis('square')
plt.xlim(0, 11)
plt.ylim(0, 11)
plt.legend()
plt.savefig('paths.png')
print('Saved paths.png')
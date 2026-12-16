# Archive maintenance

Run from any directory:

```bash
python3 path/to/guides/ros/workspace/build_archive.py
```

The default output is `guides/ros/ros-course.zip`. `--output /path/to/ros-course.zip` selects another location. The archive has a single top-level `ros-course/` folder, uses sorted entries with fixed timestamps and file permissions, and includes a SHA-256 manifest. Identical inputs produce identical ZIP bytes with the same Python/zlib implementation.

The script packages only the public workspace roots and skips build, install, log, virtual environments, Python caches, generated egg metadata, and validation directories. It does not copy or export files from the maintainer's original ROS workspace. Update the public files deliberately before regenerating the archive.

## Public export

- Source comes from the course's four local packages. Maintainer names and personal email addresses were replaced with `ROS course contributors` and `course@example.com`; placeholder package descriptions were made descriptive. Program behavior and existing license declarations are preserved.
- Each MCAP bag was rebuilt by deserializing and reserializing only the two expected numeric message types: `turtlesim/msg/Pose` on `/turtle1/pose`, and `geometry_msgs/msg/Twist` on `/turtle1/cmd_vel`. New bag metadata was generated instead of copying arbitrary producer metadata. Original recording timestamps were shifted so every bag starts at one second. Relative timestamps, values, order, topic QoS, and message counts are preserved.
- Do not replace these bags with an unreviewed recording. Inspect topic types, payloads, metadata, timestamps, and any attached records before adding data to a public download. The existing bags contain simulated turtle positions and commands only.
- The original `turtle_play` and `turtle_interfaces` license fields are unresolved placeholders. This export does not assign a new license on the author's behalf. The upstream license headers in generated tests and `my_robot/LICENSE` are retained.

After updating, run `python3 -m zipfile -t ../ros-course.zip`, compare the manifest against extracted files, and build a fresh extraction using only `/opt/ros/jazzy` as the underlay. Build artifacts do not belong in the public workspace or archive.

# ROS 2 course

[Open the course](https://isaac009.github.io/guides/ros/) or [set up the downloadable workspace](workspace/README.md). All 36 challenges run in the browser. The terminal exercises use ROS 2 Jazzy on Ubuntu 24.04.

## Edit the lessons

Run these commands from the repository root. GitHub Pages serves the checked-in HTML files directly.

1. Edit the lesson text, commands and challenge definitions in `lessons/`. Each level has four lessons. The practice controls and illustrations live in `assets/practice.js` and `assets/scenes.js`.
2. Run `node guides/ros/build.cjs` to regenerate the course homepage and all 12 lesson pages. This uses only Node's built-in modules.
3. If the ROS menu changes, edit `menu.cjs` and run `node guides/ros/build.cjs --sync-navigation`. This also updates the ROS menu in the other guides. The generator reads the other four menus from the G1 and RL overview pages.
4. Run `node --test guides/ros/tests/guide.test.cjs` and the [browser checks](tests/README.md). Include the generated pages in the commit.

## Update the course files

The source links use the public files in `workspace/`. After editing them, run `python3 guides/ros/workspace/build_archive.py` to regenerate `ros-course.zip`. See the [archive notes](workspace/PACKAGING.md) for the recording format and checks.

The homepage shows a 24-second excerpt from the included `drive2` bag, sampled every 100 ms. If that recording changes, regenerate the samples and HTML in a ROS 2 Jazzy shell.

```bash
source /opt/ros/jazzy/setup.bash
/usr/bin/python3 guides/ros/export_trace.py
node guides/ros/build.cjs
```

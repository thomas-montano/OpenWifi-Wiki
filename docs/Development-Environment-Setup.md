---
description: 'Host toolchain for openwifi builds: Vivado and Vitis 2022.2, Ubuntu packages such as libtinfo5, and the XILINX_DIR, BOARD_NAME, and other build environment variables.'
---

# Environment Setup

FPGA rebuilds and the driver, kernel, and software builds all run on the same host toolchain. Set it up once, then follow the workflow you need:

- [Software Development Workflow](Software-Development-Workflow.md) for rebuilding the driver, `sdrctl`, and full SD images.
- [FPGA Development](FPGA-Development.md) for building and modifying the FPGA design.
- [Building SD Images](Building-SD-Images.md) for assembling a card from scratch.

Each workflow has a few extras of its own, such as the FPGA's Viterbi license.

For the exact toolchain, kernel, and image versions these builds expect, see [Versions this wiki targets](Repositories.md#versions-this-wiki-targets).

## Xilinx toolchain (Vivado + Vitis)

- **Vivado 2022.2 with Vitis** installed (you need `.../Vitis`, *not* `Vitis_HLS`). If Vitis is missing, add it via *Xilinx Design Tools → Add Design Tools for Devices 2022.2*.
- The driver is cross-compiled with the kernel toolchain, so a Vivado and Vitis install is required for **both** driver and FPGA builds.
- The installer download is tens of GB and requires a free AMD (Xilinx) account from the Xilinx website.

!!! note "Which Vivado version?"
    Use Vivado 2022.2. Older instructions that name Vivado 2021.1 no longer apply. The scripts in both repos (`prepare_kernel.sh`, `make_all.sh`, `boot_bin_gen.sh`, `prepare_adi_lib.sh`, `create_ip_repo.sh`) look for `2022.2` under `$XILINX_DIR` and stop if it is missing. If the scripts change, follow the version they check for.

## Host OS and packages

- Ubuntu 18.04, 20.04, and 22.04 LTS are the tested versions. Ubuntu 24.04 is untested but works with the `libtinfo5` workaround below.
- **`libtinfo5`** for Vivado. On Ubuntu 24.04 the default `libtinfo6` does not work, so install `libtinfo5` manually:

    ```bash
    wget http://archive.ubuntu.com/ubuntu/pool/main/n/ncurses/libtinfo5_6.1-1ubuntu1.18.04.1_amd64.deb
    sudo dpkg -i ./libtinfo5_6.1-1ubuntu1.18.04.1_amd64.deb
    ```

- Windows is not supported as a build host. See [Can you develop on Windows?](FAQ-and-Resources.md#can-you-develop-on-windows) in the FAQ.

- Driver and kernel build packages:

    ```bash
    sudo apt install flex bison libssl-dev device-tree-compiler u-boot-tools -y
    ```

## Environment variables

Most host-side build steps expect these (use absolute paths):

```bash
export XILINX_DIR=/opt/Xilinx                 # dir containing Vitis/, Vivado/, etc.  (all builds)
export BOARD_NAME=zed_fmcs2                    # your board                            (all builds)
export OPENWIFI_HW_IMG_DIR=/path/to/openwifi-hw-img  # FPGA image + full SD-image builds
export ARCH_BIT=32                             # 32 for Zynq-7000, 64 for Zynq UltraScale+ (for example ZCU102)  (software builds)
```

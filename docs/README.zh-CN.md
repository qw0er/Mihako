<div align="center">

<img src="../apps/desktop/assets/app-icon.png" width="112" alt="">

# Mihako

[English](../README.md) · **简体中文**

**你的私人动画库，从订阅到播放，一站式追番。**

播放本地动画，记录追番进度，或在多台设备上共享媒体库。配置下载服务并开启自动订阅后，Mihako 还能为「在看」作品下载新集。

[![Latest release](https://img.shields.io/github/v/release/qw0er/Mihako?style=flat-square&color=22283F)](https://github.com/qw0er/Mihako/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/qw0er/Mihako/total?style=flat-square&color=BA5720)](https://github.com/qw0er/Mihako/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/qw0er/Mihako/check.yml?branch=main&style=flat-square&label=CI)](https://github.com/qw0er/Mihako/actions/workflows/check.yml)
[![License](https://img.shields.io/badge/license-AGPL--3.0-22283F?style=flat-square)](../LICENSE)

[**快速开始**](#快速开始) ·
[下载桌面端](https://github.com/qw0er/Mihako/releases/latest) ·
[自托管部署](https://qw0er.github.io/Mihako/zh-cn/download/#self-host) ·
[使用指南](guide/README.md) ·
[常见问题](#常见问题) ·
[更新日志](../CHANGELOG.md)

Windows · macOS · Linux · Web · Docker

</div>

![动画海报与观看进度](screenshots/zh-cn/library.webp)

## 主要功能

比如《孤独摇滚！》看到第 8 集，接下来只需打开动画库，点「播放第 9 集」。配置好追番账号、订阅规则和 qBittorrent 后，Mihako 会从「在看」列表创建订阅，新集匹配成功后自动下载并入库。

- **整理媒体库**。扫描多个目录，自动识别动画和剧集，手动核对不确定的匹配结果。
- **选择下载版本**。设置资源偏好，下载单集，或从整季合集中挑选需要的剧集。
- **内置播放器**。切换音轨，使用 ASS/SSA 特效字幕，按章节跳转，或从上次的位置继续播放。
- **查看放送日历**。通过[放送日历](guide/README.md#airing-schedule)查看未来 14 天的更新安排。
- **跨设备观看**。桌面端和浏览器连接同一台服务器，即可共享媒体库和播放历史。

## 界面预览

| 放送日历 · 查看未来两周 | 动画详情 · 查看订阅状态 |
| --- | --- |
| ![按日期排列的放送计划](screenshots/zh-cn/airing-schedule.webp) | ![孤独摇滚！的观看进度和订阅状态](screenshots/zh-cn/anime-details.webp) |
| **剧集 · 从第 9 集继续** | **播放器 · 选择音轨和字幕** |
| ![前八集已看，第九集可播放](screenshots/zh-cn/episodes.webp) | ![内置播放器中的海边列车演示画面](screenshots/zh-cn/player.webp) |

[手机浏览动画库](screenshots/zh-cn/mobile-library.webp) · [手机查看放送日历](screenshots/zh-cn/mobile-schedule.webp)

截图中的放送时间和观看进度为演示数据。Mihako 不提供片源。

## 快速开始

- **在这台电脑上观看**　[下载桌面端](#桌面端)，添加存放动画的文件夹即可观看，无需安装 Docker。
- **在多台设备上观看**　在 NAS 或服务器上[部署 Mihako](https://qw0er.github.io/Mihako/zh-cn/download/#self-host)，在电脑、手机和平板上共享媒体库和播放进度。

已有 Mihako 服务器？用浏览器打开服务器地址，或[连接桌面端](guide/desktop.md#local-vs-external-server)。

自动下载需要配置资源来源和 qBittorrent。部署服务器时可[一并安装 qBittorrent 和 Jackett](guide/deployment.md#optional-services)。

| 平台 | 架构 | 安装包或部署方式 |
| --- | --- | --- |
| Windows | x64 | `.exe` |
| macOS | Apple 芯片（arm64） | `.dmg` |
| Linux | x64 | `.AppImage`、`.deb` 或 `.rpm` |
| 自托管 | 服务器 | [Docker Compose](#自托管服务器) 或 [Podman Quadlet](guide/deployment.md#rootless-podman-quadlet) |

### 桌面端

从[最新发行版](https://github.com/qw0er/Mihako/releases/latest)的 **Assets** 下载对应平台的安装包。

安装包未经签名，macOS 版本也未经 Apple 公证。

1. 打开 Mihako，应用会自动启动内置服务器并在本机登录。
2. 在空媒体库点击 **添加文件夹** 开始扫描。也可在 **设置 → 媒体库 → 资源目录** 添加目录。
3. 打开媒体库即可观看。在账户设置中启用本地追踪，或关联追番平台账号。

Windows、macOS 和 AppImage 版本内置 FFmpeg 和 FFprobe，DEB 和 RPM 包通过系统依赖安装这两个工具。连接已有服务器的步骤见[桌面端指南](guide/desktop.md#local-vs-external-server)。

### 自托管服务器

[**生成部署命令**](https://qw0er.github.io/Mihako/zh-cn/download/#self-host)，选择访问方式、已有媒体目录和可选的下载服务。将生成的命令复制到 NAS 或服务器上执行，然后按照安装器提示获取初始密码并登录。

<details>
<summary>仅在本机试用 Docker Compose</summary>

需要 Docker、Compose v2 和 Python 3.9 或更高版本。以下命令仅启动网页端和后端，监听 `127.0.0.1:3000`，使用托管媒体卷，不会挂载已有目录。

```sh
curl -fsSL https://raw.githubusercontent.com/qw0er/Mihako/main/scripts/install.pyz -o /tmp/mihako-install.pyz
python3 /tmp/mihako-install.pyz install --engine docker --deploy-dir "$HOME/mihako"
```

</details>

手动安装、修改已有部署或仅部署后端，请参阅[部署指南](guide/deployment.md)。

## 服务集成

| 服务 | 用途 |
| --- | --- |
| AniList、Bangumi、MyAnimeList | 获取动画元数据，同步观看状态和剧集进度。 |
| Jackett | 通过已配置的索引器搜索资源。 |
| qBittorrent | 下载资源，完成后由 Mihako 校验并导入媒体库。 |

一次只能关联一个追番账号。也可以使用本地追踪，将进度保存在自己的 Mihako 服务器上。

## 常见问题

<details>
<summary>需要单独部署服务器吗？</summary>

不需要。桌面端自带本地服务器。想在浏览器或其他电脑上访问同一个媒体库时，可以选择自托管部署。

</details>

<details>
<summary>不关联追番账号也能记录进度吗？</summary>

可以。在账户设置中选择本地追踪，即可将追番列表和剧集进度保存在自己的 Mihako 服务器上。

</details>

<details>
<summary>Mihako 提供片源吗？</summary>

Mihako 不附带视频或在线片库。你可以添加自己的文件，也可以自行配置资源来源和下载客户端，下载有权获取的内容。

</details>

<details>
<summary>可以直接使用已有的动画收藏吗？</summary>

可以。将已有文件夹添加为资源目录，Mihako 会原地扫描文件，识别不确定的条目可手动核对。使用 Docker 时，请在部署时配置[媒体目录](guide/deployment.md#media-directories)。

</details>

<details>
<summary>桌面端可以连接自托管服务器吗？</summary>

可以。在 **设置 → 桌面 → 服务器连接** 中选择外部服务器，填写地址和密码。建议使用 HTTPS。在可信局域网内，可由管理员[开启 HTTP 设备登录](guide/deployment.md#device-access-over-http)。连接后，桌面端和浏览器共享媒体库和播放历史。

</details>

## 文档

以下文档为英文。

- [使用指南](guide/README.md) · [播放与兼容性](guide/README.md#playback) · [桌面端设置](../apps/desktop/README.md)
- [服务器部署](guide/deployment.md) · [配置](guide/operations.md) · [备份](guide/deployment.md#backup-and-recovery) · [更新](guide/deployment.md#updates)

## 参与开发

请先阅读[开发指南](development/README.md)，了解如何在本地运行项目并检查改动。[架构概览](development/architecture.md)介绍了各模块如何协作。

## 许可证

[GNU Affero General Public License v3.0](../LICENSE)。

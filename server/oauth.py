"""第三方 OAuth 登录：微信（开放平台扫码 + 公众号网页授权）与 QQ 互联。

设计要点：
- 凭证全部走环境变量；另有总开关 OAUTH_ENABLED（默认关＝未开放），
  未开放时前端入口禁用、授权与回调接口一律拒绝，不再回落模拟授权。
- 用 Python 标准库 urllib 发请求，不引入新依赖，兼容 Python 3.8。
- 只负责「换到第三方身份 + 映射到本地 userId」，不直接发会话；
  前端拿到 userId 后仍要过原有的图片验证码关卡（finish-login）才建立会话。
- 身份映射存 oauth_identities 表，openid 以 (provider, mode) 区分，避免污染 users 主表。

环境变量：
    WECHAT_OPEN_APPID / WECHAT_OPEN_SECRET   微信开放平台「网站应用」（PC 扫码）
    WECHAT_MP_APPID    / WECHAT_MP_SECRET     微信公众号（认证服务号，网页授权）
    QQ_APPID           / QQ_APPKEY            QQ 互联「网站应用」
    OAUTH_REDIRECT_BASE                       对外回调根地址，如 https://example.com
                                              （未设时从请求 Host 推导）
    OAUTH_ENABLED                             总开关，1/true/yes/on 才开放；默认关＝未开放

回调地址约定（需在开放平台/公众号/QQ互联后台逐条登记为「授权回调域名」）：
    {BASE}/api/auth/oauth/callback/wechat-qr
    {BASE}/api/auth/oauth/callback/wechat-mp
    {BASE}/api/auth/oauth/callback/qq
"""

from __future__ import annotations

import json
import os
import time
import urllib.parse
import urllib.request
from typing import Optional

# 微信扫码授权（PC 网页）
_WX_QR_AUTHORIZE = "https://open.weixin.qq.com/connect/qrconnect"
# 微信公众号网页授权（微信内置浏览器）
_WX_MP_AUTHORIZE = "https://open.weixin.qq.com/connect/oauth2/authorize"
_WX_TOKEN = "https://api.weixin.qq.com/sns/oauth2/access_token"
_WX_USERINFO = "https://api.weixin.qq.com/sns/userinfo"
# QQ 互联
_QQ_AUTHORIZE = "https://graph.qq.com/oauth2.0/authorize"
_QQ_TOKEN = "https://graph.qq.com/oauth2.0/token"
_QQ_OPENID = "https://graph.qq.com/oauth2.0/me"
_QQ_USERINFO = "https://graph.qq.com/user/get_user_info"

STATE_TTL_MS = 10 * 60 * 1000   # 授权 state 10 分钟有效
TICKET_TTL_MS = 5 * 60 * 1000   # 回调票据 5 分钟有效

# provider 形态：wechat-qr / wechat-mp / qq
MODES = ("wechat-qr", "wechat-mp", "qq")


def _env(name: str) -> str:
    return (os.environ.get(name) or "").strip()


def credentials(mode: str) -> tuple[str, str]:
    """返回 (appid, secret)。未配置时返回空串。"""
    if mode == "wechat-qr":
        return _env("WECHAT_OPEN_APPID"), _env("WECHAT_OPEN_SECRET")
    if mode == "wechat-mp":
        return _env("WECHAT_MP_APPID"), _env("WECHAT_MP_SECRET")
    if mode == "qq":
        return _env("QQ_APPID"), _env("QQ_APPKEY")
    return "", ""


def is_configured(mode: str) -> bool:
    appid, secret = credentials(mode)
    return bool(appid and secret)


def is_open() -> bool:
    """第三方登录总开关。默认关闭＝未开放；配好凭证后显式设 OAUTH_ENABLED=1 才放开。

    与「是否配置了凭证」分开：即使误填了凭证，只要开关没开，入口依然是未开放状态。
    """
    return _env("OAUTH_ENABLED").lower() in ("1", "true", "yes", "on")


def is_enabled(mode: str) -> bool:
    """该形态是否真正可用：总开关已开且凭证齐备。"""
    return is_open() and is_configured(mode)


def status() -> dict:
    """给前端的可用性清单。enabled 才是「能不能点」的唯一依据。"""
    opened = is_open()
    return {
        mode: {
            "configured": is_configured(mode),
            "enabled": opened and is_configured(mode),
        }
        for mode in MODES
    }


def callback_url(mode: str, request) -> str:
    """拼出该形态的 OAuth 回调地址。根地址优先取环境变量，否则从请求推导。"""
    base = _env("OAUTH_REDIRECT_BASE").rstrip("/")
    if not base:
        # 从请求推导：兼容本地 dev 与同源生产两种部署
        host = request.headers.get("host", "127.0.0.1:27342")
        # 生产经 Nginx 反代时 X-Forwarded-Proto 由 Nginx 注入
        proto = request.headers.get("x-forwarded-proto", request.url.scheme or "http")
        base = f"{proto}://{host}"
    return f"{base}/api/auth/oauth/callback/{mode}"


def authorize_url(mode: str, state: str, request) -> Optional[str]:
    """生成授权跳转地址；未配置凭证返回 None。"""
    appid, _ = credentials(mode)
    if not appid:
        return None
    redirect = urllib.parse.quote(callback_url(mode, request), safe="")
    if mode == "wechat-qr":
        params = {
            "appid": appid,
            "redirect_uri": callback_url(mode, request),
            "response_type": "code",
            "scope": "snsapi_login",
            "state": state,
        }
        # qrconnect 要求 redirect_uri 做 urlencode
        params["redirect_uri"] = redirect
        return _WX_QR_AUTHORIZE + "?" + urllib.parse.urlencode(params) + "#wechat_redirect"
    if mode == "wechat-mp":
        params = {
            "appid": appid,
            "redirect_uri": redirect,
            "response_type": "code",
            "scope": "snsapi_userinfo",
            "state": state,
        }
        return _WX_MP_AUTHORIZE + "?" + urllib.parse.urlencode(params) + "#wechat_redirect"
    if mode == "qq":
        params = {
            "response_type": "code",
            "client_id": appid,
            "redirect_uri": redirect,
            "state": state,
            "scope": "get_user_info",
        }
        return _QQ_AUTHORIZE + "?" + urllib.parse.urlencode(params)
    return None


def _http_get(url: str, timeout: int = 15) -> str:
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "quiz-hub-oauth/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", "replace")


def _json_get(url: str, timeout: int = 15) -> dict:
    return json.loads(_http_get(url, timeout))


def exchange_code(mode: str, code: str, request) -> dict:
    """用 code 换第三方身份。返回 {openid, unionid, nickname, avatar}。

    失败时抛 ValueError（含可读原因）。
    """
    appid, secret = credentials(mode)
    if not appid or not secret:
        raise ValueError("该登录方式尚未配置")
    redirect = callback_url(mode, request)

    if mode in ("wechat-qr", "wechat-mp"):
        token_url = (
            f"{_WX_TOKEN}?appid={urllib.parse.quote(appid)}"
            f"&secret={urllib.parse.quote(secret)}"
            f"&code={urllib.parse.quote(code)}"
            f"&grant_type=authorization_code"
        )
        token = _json_get(token_url)
        if "errcode" in token:
            raise ValueError(f"微信授权失败：{token.get('errmsg', token.get('errcode'))}")
        openid = token.get("openid", "")
        if not openid:
            raise ValueError("微信未返回用户标识")
        unionid = token.get("unionid", "")
        access_token = token.get("access_token", "")
        nickname, avatar = "微信用户", ""
        if access_token:
            info = _json_get(
                f"{_WX_USERINFO}?access_token={urllib.parse.quote(access_token)}"
                f"&openid={urllib.parse.quote(openid)}&lang=zh_CN"
            )
            if "errcode" not in info:
                nickname = info.get("nickname") or nickname
                avatar = info.get("headimgurl") or ""
        return {"openid": openid, "unionid": unionid, "nickname": nickname, "avatar": avatar}

    if mode == "qq":
        token_url = (
            f"{_QQ_TOKEN}?grant_type=authorization_code"
            f"&client_id={urllib.parse.quote(appid)}"
            f"&client_secret={urllib.parse.quote(secret)}"
            f"&code={urllib.parse.quote(code)}"
            f"&redirect_uri={urllib.parse.quote(redirect, safe='')}"
        )
        raw = _http_get(token_url)
        parsed = urllib.parse.parse_qs(raw)
        if "error" in parsed:
            raise ValueError(f"QQ 授权失败：{parsed.get('error_description', parsed['error'])[0]}")
        access_token = parsed.get("access_token", [""])[0]
        if not access_token:
            raise ValueError("QQ 未返回访问凭证")
        me_raw = _http_get(f"{_QQ_OPENID}?access_token={urllib.parse.quote(access_token)}")
        # 返回形如 callback( {"client_id":"...","openid":"..."} );
        start, end = me_raw.find("{"), me_raw.rfind("}")
        if start < 0 or end < 0:
            raise ValueError("QQ 未返回用户标识")
        me = json.loads(me_raw[start : end + 1])
        openid = me.get("openid", "")
        if not openid:
            raise ValueError("QQ 未返回有效 openid")
        nickname, avatar = "QQ 用户", ""
        try:
            info = _json_get(
                f"{_QQ_USERINFO}?access_token={urllib.parse.quote(access_token)}"
                f"&oauth_consumer_key={urllib.parse.quote(appid)}"
                f"&openid={urllib.parse.quote(openid)}"
            )
            nickname = info.get("nickname") or nickname
            avatar = info.get("figureurl_qq_2") or info.get("figureurl_qq_1") or ""
        except Exception:
            pass
        return {"openid": openid, "unionid": "", "nickname": nickname, "avatar": avatar}

    raise ValueError("不支持的登录方式")

// device-a2a UI copy — English source string → Chinese.
// Flat keys; merged into ZH in src/i18n.ts. Keep this file flat (no nesting).
export const deviceA2a: Record<string, string> = {
  // GitHub Device Flow connection + A2A settings (2026-11-15)
  'GitHub account': 'GitHub 账号',
  'Optional GitHub App Device Flow connection. It proves your GitHub identity and lists App installations; GitHub writes still use the PAT and automation credentials.':
    '可选的 GitHub App Device Flow 连接：用于确认 GitHub 身份并列出 App 安装；GitHub 写操作仍走 PAT 与自动化凭据。',
  'Disconnect': '断开连接',
  'GitHub App installations': 'GitHub App 安装',
  'selected repositories': '指定仓库',
  'No App installation found. Install the App to grant repository access.':
    '未找到 App 安装。安装 App 后才能访问仓库。',
  'Install the GitHub App': '安装 GitHub App',
  'Open the verification page and enter this code:': '打开验证页面并输入此代码：',
  'Copy code': '复制代码',
  'Device code copied': '设备代码已复制',
  'Open GitHub': '打开 GitHub',
  'Waiting for authorization…': '等待授权…',
  'Connect GitHub': '连接 GitHub',
  'Set GITHUB_APP_CLIENT_ID in ~/.repogy/credentials.env, then restart the server.':
    '在 ~/.repogy/credentials.env 设置 GITHUB_APP_CLIENT_ID，然后重启服务。',
  'GitHub authorization did not complete. Try again.': 'GitHub 授权未完成，请重试。',
  'GitHub account disconnected': 'GitHub 账号已断开',
  'A2A / Agent Card': 'A2A / Agent Card',
  'A2A is enabled for bearer-token clients. Plan mode is the default; execute mode enqueues real automation actions.':
    'A2A 已启用（Bearer Token 客户端）。默认 plan 模式；execute 模式会入队真实自动化动作。',
  'A2A is disabled until REPOGY_A2A_TOKEN is set in ~/.repogy/credentials.env.':
    'A2A 未启用：需在 ~/.repogy/credentials.env 设置 REPOGY_A2A_TOKEN。',
  'Agent card': 'Agent Card',
  'Agent card URL copied': 'Agent Card 地址已复制',
  'Skills': '技能',
  'GitHub authorization expired — reconnect to refresh access.': 'GitHub 授权已过期 — 请重新连接以刷新访问。',
  'Reconnect': '重新连接',
  'Access expires': '访问有效期至',
  'A2A token generated': 'A2A Token 已生成',
  'A2A token revoked': 'A2A Token 已撤销',
  'Generate token': '生成 Token',
  'Regenerate token': '重新生成 Token',
  'Revoke token': '撤销 Token',
  'Copy it now — the token is not shown again.': '立即复制 — 该 Token 不会再次显示。',
  'Configured via credentials.env': '已通过 credentials.env 配置',
  'Configured in config.json': '已配置在 config.json',
  'No A2A token configured yet.': '尚未配置 A2A Token。',
  'Token hint': 'Token 提示',
  'A2A token copied': 'A2A Token 已复制',
  'A2A is disabled until you generate a token or set REPOGY_A2A_TOKEN in ~/.repogy/credentials.env.':
    'A2A 未启用：请生成 Token，或在 ~/.repogy/credentials.env 设置 REPOGY_A2A_TOKEN。',
};

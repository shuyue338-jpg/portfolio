export function parseNetdiskLink(input) {
  let data;
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(input)); } catch { throw new Error('网盘入口信息无效。'); }
  if (data.version !== 1 || typeof data.url !== 'string' || typeof data.accessCode !== 'string' || !/^[a-zA-Z0-9]{4}$/.test(data.accessCode)) throw new Error('网盘地址或提取码无效。');
  let url;
  try { url = new URL(data.url); } catch { throw new Error('网盘地址无效。'); }
  if (url.protocol !== 'https:' || url.hostname !== 'pan.baidu.com' || url.username || url.password || url.port || !/^\/s\/[a-zA-Z0-9_-]+$/.test(url.pathname)) throw new Error('请使用百度网盘的 HTTPS 分享链接。');
  url.searchParams.set('pwd', data.accessCode);
  return { url: url.href, accessCode: data.accessCode, provider: '百度网盘' };
}

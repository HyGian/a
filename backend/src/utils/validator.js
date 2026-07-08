export function isValidIp(ip) {
  if (!ip || ip === '*' || ip === '0.0.0.0/0') return true;
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)(?:\.(?!$)|$)){4}$/;
  const cidrRegex = /^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/;
  return ipv4Regex.test(ip) || cidrRegex.test(ip);
}

export function validateRule(data) {
  const errors = [];
  const { chain, protocol, action, source_ip, dest_ip, port } = data;
  if (!['INPUT', 'OUTPUT', 'FORWARD'].includes(chain)) errors.push('Invalid chain');
  if (!['tcp', 'udp', 'icmp', 'all'].includes(protocol)) errors.push('Invalid protocol');
  if (!['ACCEPT', 'DROP', 'REJECT'].includes(action)) errors.push('Invalid action');
  if (source_ip && !isValidIp(source_ip)) errors.push('Invalid source IP');
  if (dest_ip && !isValidIp(dest_ip)) errors.push('Invalid dest IP');
  if (port !== undefined && port !== null && (port < 1 || port > 65535)) errors.push('Invalid port');
  return errors;
}

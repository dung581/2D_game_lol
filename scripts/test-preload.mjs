// tsx asks Node for a POSIX uid to name its temporary cache. On Windows, some
// Node 26 builds fail that lookup with uv_os_get_passwd/ENOMEM. tsx only uses
// this value for a cache directory, so provide a stable Windows-only sentinel.
if (process.platform === 'win32' && typeof process.geteuid !== 'function') {
  process.geteuid = () => 0;
}

await import('tsx');

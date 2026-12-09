"""SINAG 2026 Poster Evaluation - local Wi-Fi server.
Serves the app to phones on the same network. Run via "Start SINAG server.bat"."""
import http.server, socket, sys, os

PORT = 8080
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'www')

class Handler(http.server.SimpleHTTPRequestHandler):
    # Windows can map .js to text/plain from the registry; browsers then refuse to run the app.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
                      '.html': 'text/html', '.json': 'application/json',
                      '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml'}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass

def lan_ips():
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    return sorted(ip for ip in ips if not ip.startswith(('127.', '169.254.')))

if __name__ == '__main__':
    try:
        srv = http.server.ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
    except OSError:
        print(f'\n  Port {PORT} is busy. Close the other server window and try again.')
        sys.exit(1)
    print('\n  SINAG 2026 Poster Evaluation is running.\n')
    print('  On each phone (connected to the SAME Wi-Fi), open Safari and go to:\n')
    for ip in lan_ips():
        print(f'      http://{ip}:{PORT}')
    print(f'\n  On this laptop (tabulator, camera scan works here): http://localhost:{PORT}')
    print('\n  Keep this window open during the event. Press Ctrl+C to stop.\n')
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass

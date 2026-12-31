"""Small local web server for previewing the site.
Python's built-in one ignores partial-download ("Range") requests, and Safari will not play videos without them.
Usage: python3 local-server.py [port] [address]"""
import http.server, os, re, sys


class Handler(http.server.SimpleHTTPRequestHandler):
    left = None

    def send_head(self):
        self.left = None
        path = self.translate_path(self.path)
        m = re.match(r"bytes=(\d*)-(\d*)$", self.headers.get("Range", "").strip())
        if not m or not any(m.groups()) or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        if m.group(1):
            start, end = int(m.group(1)), min(int(m.group(2) or size - 1), size - 1)
        else:
            start, end = max(size - int(m.group(2)), 0), size - 1
        if start > end:
            self.send_response(416)
            self.send_header("Content-Range", "bytes */%d" % size)
            self.end_headers()
            return None
        f = open(path, "rb")
        f.seek(start)
        self.left = end - start + 1
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.send_header("Content-Length", str(self.left))
        self.end_headers()
        return f

    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def copyfile(self, src, dst):
        try:
            if self.left is None:
                return super().copyfile(src, dst)
            while self.left > 0:
                chunk = src.read(min(65536, self.left))
                if not chunk:
                    break
                dst.write(chunk)
                self.left -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass  # the browser stopped the download, e.g. the video was closed


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 64


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5174
    try:
        Server((sys.argv[2] if len(sys.argv) > 2 else "", port), Handler).serve_forever()
    except KeyboardInterrupt:
        pass

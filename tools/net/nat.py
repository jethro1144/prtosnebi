# One socket asks several public STUN servers which outside port they see. Same port everywhere = direct links work with most friends.
import os, socket, struct
def ask(s, host, port):
    tid = os.urandom(12); s.sendto(struct.pack('!HHI', 1, 0, 0x2112A442) + tid, (socket.gethostbyname(host), port))
    while True:
        d, _ = s.recvfrom(1024)
        if d[8:20] != tid: continue
        i = 20
        while i < len(d):
            t, n = struct.unpack('!HH', d[i:i + 4])
            if t in (1, 0x20): p = struct.unpack('!H', d[i + 6:i + 8])[0]; return p ^ 0x2112 if t == 0x20 else p
            i += 4 + (n + 3) // 4 * 4
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.settimeout(3); seen = []
for h, p in (('stun.l.google.com', 19302), ('stun1.l.google.com', 19302), ('stun.cloudflare.com', 3478)):
    try: seen.append(ask(s, h, p)); print(h, 'answered')
    except Exception as e: print(h, 'no answer', type(e).__name__)
print('servers that answered:', len(seen), '| different outside ports:', len(set(seen)), '| keeps the inside port:', seen and seen[0] == s.getsockname()[1])

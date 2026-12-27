// ფრთოსნები: LAN server. Serves the game to the computers in the same network and passes messages between them. Nothing leaves the network.
// No installation: LAN.bat compiles and starts this file with the .NET that is part of Windows. The full game file is index.html next to it.
using System; using System.Collections.Generic; using System.IO; using System.Net; using System.Net.NetworkInformation; using System.Net.Sockets; using System.Security.Cryptography; using System.Text; using System.Threading;

public static class LanGame {
  class Peer { public int Id; public TcpClient T; public Stream S; public object Gate = new object(); public bool Open = true; }
  static readonly object Lock = new object(); static Peer host; static readonly Dictionary<int, Peer> guests = new Dictionary<int, Peer>(); static byte[] page; static int port;

  public static string[] Addresses() {
    var good = new List<string>(); var rest = new List<string>();
    foreach (var n in NetworkInterface.GetAllNetworkInterfaces()) {
      if (n.OperationalStatus != OperationalStatus.Up || n.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue; var p = n.GetIPProperties();
      foreach (var a in p.UnicastAddresses) { var b = a.Address.GetAddressBytes(); if (b.Length != 4) continue; bool home = b[0] == 192 && b[1] == 168 || b[0] == 10 || b[0] == 172 && b[1] >= 16 && b[1] < 32; if (!home) continue; (p.GatewayAddresses.Count > 0 ? good : rest).Add(a.Address.ToString()); }
    }
    good.AddRange(rest); return good.ToArray();
  }

  public static void Run(string dir, int wanted, bool onlyThisPc, bool open) {
    page = File.ReadAllBytes(Path.Combine(dir, "index.html")); TcpListener l = null;
    for (port = wanted; port < wanted + 10; port++) { try { l = new TcpListener(onlyThisPc ? IPAddress.Loopback : IPAddress.Any, port); l.ExclusiveAddressUse = true; l.Start(); break; } catch (SocketException) { l = null; } }
    if (l == null) { Console.WriteLine("  თავისუფალი პორტი ვერ მოიძებნა."); return; }
    var ips = Addresses(); Console.WriteLine("\n  ფრთოსნები: თამაში ერთ ქსელში, ინტერნეტის გარეშე\n\n  თუ Windows ნებართვას გკითხავს, მონიშნე Private და დააჭირე \"Allow access\".\n  ეს ფანჯარა ღია დატოვე, სანამ თამაშობთ. (Keep this window open.)\n");
    Console.WriteLine("  შენთვის (you):            http://localhost:" + port + "/"); foreach (var a in ips) Console.WriteLine("  მეგობრებისთვის (friends): http://" + a + ":" + port + "/"); if (ips.Length == 0) Console.WriteLine("  ეს კომპიუტერი ქსელში არ არის: შეაერთე Wi-Fi ან კაბელი და თავიდან გახსენი."); Console.WriteLine();
    if (open) try { System.Diagnostics.Process.Start("http://localhost:" + port + "/"); } catch (Exception) { }
    while (true) { var c = l.AcceptTcpClient(); var t = new Thread(() => { try { Serve(c); } catch (Exception) { } finally { c.Close(); } }); t.IsBackground = true; t.Start(); }
  }

  static void Serve(TcpClient c) {
    c.NoDelay = true; c.ReceiveTimeout = 10000; c.SendTimeout = 4000; var s = c.GetStream(); var head = new StringBuilder(); int b; while (!head.ToString().EndsWith("\r\n\r\n")) { b = s.ReadByte(); if (b < 0 || head.Length > 16000) return; head.Append((char)b); }
    var lines = head.ToString().Split(new[] { "\r\n" }, StringSplitOptions.None); var first = lines[0].Split(' '); if (first.Length < 2 || first[0] != "GET") { Reply(s, "405 Method Not Allowed", "text/plain", new byte[0]); return; }
    string key = null, from = null, at = null; foreach (var x in lines) { int i = x.IndexOf(':'); if (i < 1) continue; var n = x.Substring(0, i).ToLowerInvariant(); var v = x.Substring(i + 1).Trim(); if (n == "sec-websocket-key") key = v; else if (n == "origin") from = v; else if (n == "host") at = v; }
    var path = first[1]; if (path.StartsWith("/ws?") && key != null) { if (from != "http://" + at) { Reply(s, "403 Forbidden", "text/plain", new byte[0]); return; } Socket(c, s, key, path == "/ws?host"); return; }
    if (path == "/lan") { bool on; lock (Lock) on = host != null; var ips = Addresses(); for (int i = 0; i < ips.Length; i++) ips[i] = "\"" + ips[i] + "\""; Reply(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"lan\":true,\"host\":" + (on ? "true" : "false") + ",\"port\":" + port + ",\"ips\":[" + string.Join(",", ips) + "]}")); }
    else if (path == "/" || path.StartsWith("/?") || path == "/index.html") Reply(s, "200 OK", "text/html; charset=utf-8", page); else Reply(s, "404 Not Found", "text/plain", new byte[0]);
  }
  static void Reply(Stream s, string code, string type, byte[] body) { var h = Encoding.ASCII.GetBytes("HTTP/1.1 " + code + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n"); s.Write(h, 0, h.Length); s.Write(body, 0, body.Length); s.Flush(); }

  static void Send(Peer p, int op, byte[] a, int from, int len, int id) { // id >= 0: one byte in front says who it is from
    int n = len + (id >= 0 ? 1 : 0); var f = new byte[(n < 126 ? 2 : n < 65536 ? 4 : 10) + n]; int k = 0; f[k++] = (byte)(0x80 | op); if (n < 126) f[k++] = (byte)n; else if (n < 65536) { f[k++] = 126; f[k++] = (byte)(n >> 8); f[k++] = (byte)n; } else { f[k++] = 127; for (int i = 7; i >= 0; i--) f[k++] = (byte)((long)n >> (8 * i)); }
    if (id >= 0) f[k++] = (byte)id; Buffer.BlockCopy(a, from, f, k, len); try { lock (p.Gate) p.S.Write(f, 0, f.Length); } catch (Exception) { p.Open = false; p.T.Close(); }
  }
  static void End(Peer p, int code) { Send(p, 8, new[] { (byte)(code >> 8), (byte)code }, 0, 2, -1); p.Open = false; }
  static bool Fill(Stream s, byte[] a, int n) { int k = 0; while (k < n) { int r = s.Read(a, k, n - k); if (r <= 0) return false; k += r; } return true; }

  static void Socket(TcpClient c, Stream s, string key, bool wantsHost) {
    string ok; using (var h = SHA1.Create()) ok = Convert.ToBase64String(h.ComputeHash(Encoding.ASCII.GetBytes(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"))); var hi = Encoding.ASCII.GetBytes("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + ok + "\r\n\r\n"); s.Write(hi, 0, hi.Length);
    var me = new Peer { T = c, S = s }; c.ReceiveTimeout = 20000; Peer h0 = null; int no = 0;
    lock (Lock) { if (wantsHost) { if (host != null) no = 4001; else host = me; } else if (host == null) no = 4004; else { int id = 1; while (guests.ContainsKey(id)) id++; if (id > 60) no = 4001; else { me.Id = id; guests[id] = me; h0 = host; } } } if (no > 0) { End(me, no); return; } if (h0 != null) Send(h0, 2, new byte[] { 0, 1, (byte)me.Id }, 0, 3, -1);
    try {
      var hd = new byte[14]; var whole = new MemoryStream(); while (me.Open) {
        if (!Fill(s, hd, 2)) break; int op = hd[0] & 15; bool fin = (hd[0] & 128) != 0; long n = hd[1] & 127; if ((hd[1] & 128) == 0) break; if (n == 126) { if (!Fill(s, hd, 2)) break; n = hd[0] << 8 | hd[1]; } else if (n == 127) { if (!Fill(s, hd, 8)) break; n = 0; for (int i = 0; i < 8; i++) n = n << 8 | hd[i]; } if (n > 1 << 20) break; var m = new byte[4]; if (!Fill(s, m, 4)) break; var d = new byte[n]; if (!Fill(s, d, (int)n)) break; for (int i = 0; i < d.Length; i++) d[i] ^= m[i & 3];
        if (op == 8) break; if (op == 9) { Send(me, 10, d, 0, d.Length, -1); continue; } if (op == 10) continue; if (whole.Length + n > 1 << 20) break; whole.Write(d, 0, d.Length); if (!fin) continue; d = whole.ToArray(); whole.SetLength(0); if (d.Length == 0) continue;
        if (wantsHost) { if (d[0] == 0) { if (d.Length == 3 && d[1] == 3) { Peer g; lock (Lock) guests.TryGetValue(d[2], out g); if (g != null) End(g, 1000); } continue; } Peer to; lock (Lock) guests.TryGetValue(d[0], out to); if (to != null) Send(to, 2, d, 1, d.Length - 1, -1); }
        else { Peer h; lock (Lock) h = host; if (h != h0) break; Send(h, 2, d, 0, d.Length, me.Id); }
      }
    } catch (IOException) { } finally {
      me.Open = false; if (wantsHost) { List<Peer> all; lock (Lock) { host = null; all = new List<Peer>(guests.Values); guests.Clear(); } foreach (var g in all) { End(g, 1001); g.T.Close(); } } else { Peer h = null; lock (Lock) { Peer x; if (guests.TryGetValue(me.Id, out x) && x == me) { guests.Remove(me.Id); h = host; } } if (h != null) Send(h, 2, new byte[] { 0, 2, (byte)me.Id }, 0, 3, -1); }
    }
  }
}

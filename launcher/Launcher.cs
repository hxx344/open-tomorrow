using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("余烬防线 · 旧客运站")]
[assembly: System.Reflection.AssemblyProduct("余烬防线 · 旧客运站")]

internal sealed class Launcher : Form
{
    private const string Home = "http://127.0.0.1:17835/";
    private const string Scenario = "depot-v4";
    private static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    private static readonly string Saves = Path.Combine(Root, "saves", Scenario);
    private static readonly Color Gold = Color.FromArgb(255, 173, 78);
    private static readonly Color Paper = Color.FromArgb(242, 239, 230);
    private static readonly Color Slate = Color.FromArgb(24, 28, 30);
    private readonly bool verify;
    private readonly float scale;
    private readonly Label status, note;
    private readonly Button open, folder, quit;
    private Bitmap cover;
    private Process host;
    private bool stopping;

    [DllImport("user32.dll")]
    private static extern bool SetProcessDPIAware();

    [STAThread]
    private static void Main(string[] args)
    {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Directory.SetCurrentDirectory(Root);
        bool verify = Array.IndexOf(args, "--verify") >= 0;
        if (verify) Environment.ExitCode = 1;
        using (var form = new Launcher(verify)) Application.Run(form);
    }

    private int Px(int value) { return (int)Math.Round(value * scale); }
    private Rectangle Box(int x, int y, int w, int h)
    {
        return new Rectangle(Px(x), Px(y), Px(w), Px(h));
    }
    private Font Face(int size, bool bold)
    {
        return new Font("Microsoft YaHei UI", size * scale,
            bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel);
    }

    private Label Line(int y, int height, int size, bool bold)
    {
        var label = new Label {
            Bounds = Box(27, y, 586, height), ForeColor = Color.FromArgb(205, 209, 205),
            Font = Face(size, bold), UseMnemonic = false, AutoEllipsis = true
        };
        Controls.Add(label);
        return label;
    }

    private Button ActionButton(string title, int x, int width, bool primary, EventHandler action)
    {
        var button = new Button {
            Text = title, Bounds = Box(x, 321, width, 45), Cursor = Cursors.Hand,
            BackColor = primary ? Gold : Color.FromArgb(53, 62, 65),
            ForeColor = primary ? Slate : Paper, FlatStyle = FlatStyle.Flat,
            Font = Face(15, true), UseVisualStyleBackColor = false
        };
        button.FlatAppearance.BorderSize = 0;
        button.FlatAppearance.MouseOverBackColor = primary
            ? Color.FromArgb(255, 202, 132) : Color.FromArgb(70, 81, 84);
        button.Click += action;
        Controls.Add(button);
        return button;
    }

    private Launcher(bool verify)
    {
        this.verify = verify;
        if (verify) { ShowInTaskbar = false; Opacity = 0; }
        using (var g = CreateGraphics()) scale = g.DpiX / 96f;
        AutoScaleMode = AutoScaleMode.None;
        Text = "余烬防线 · 旧客运站";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        BackColor = Slate;
        ClientSize = new Size(Px(640), Px(391));
        DoubleBuffered = true;
        try {
            using (var image = Image.FromFile(Path.Combine(Root, "dist", "cover.png")))
                cover = new Bitmap(image);
        }
        catch (IOException) { }
        catch (ArgumentException) { }
        catch (OutOfMemoryException) { } // GDI+ also reports invalid images this way.

        status = Line(218, 35, 21, true);
        note = Line(262, 52, 14, false);
        open = ActionButton("重新打开游戏", 27, 216, true, delegate { OpenBrowser(); });
        folder = ActionButton("打开存档", 254, 174, false, delegate { OpenSaves(); });
        quit = ActionButton("保存并退出", 439, 174, false, delegate { Close(); });
        open.Enabled = false;
        State("正在启动主机", Gold, "准备好后，游戏会自动在默认浏览器中打开。");
        Shown += StartGame;
        FormClosing += StopGame;
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        var g = e.Graphics;
        var banner = Box(0, 0, 640, 204);
        if (cover != null) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            int h = Math.Min(cover.Height, cover.Width * 204 / 640);
            var crop = new Rectangle(0, (cover.Height - h) / 2, cover.Width, h);
            g.DrawImage(cover, banner, crop, GraphicsUnit.Pixel);
        }
        using (var shade = new LinearGradientBrush(Box(0,0,395,204),
            Color.FromArgb(222, Slate), Color.FromArgb(0, Slate), 0f))
            g.FillRectangle(shade, Box(0,0,395,204));
        using (var fade = new LinearGradientBrush(Box(0,130,640,75),
            Color.FromArgb(0, Slate), Slate, 90f))
            g.FillRectangle(fade, Box(0,132,640,72));
        using (var accent = new SolidBrush(Gold))
            g.FillRectangle(accent, Box(30,49,35,4));
        using (var font = Face(13,true)) {
            g.DrawString("第一关    /    旧客运站", font, Brushes.WhiteSmoke, Px(72), Px(40));
            g.DrawString("1–4 人合作城防     /     局域网主机", font, Brushes.WhiteSmoke, Px(27), Px(132));
        }
        using (var font = Face(37,true))
        using (var title = new SolidBrush(Paper))
            g.DrawString("余烬防线", font, title, Px(23), Px(68));
    }

    private void State(string heading, Color color, string detail)
    {
        status.Text = heading;
        status.ForeColor = color;
        note.Text = detail;
    }

    private void Failed(string heading, string detail)
    {
        if (verify) {
            Console.Error.WriteLine(heading + " " + detail);
            Close();
            return;
        }
        open.Enabled = false;
        quit.Enabled = true;
        quit.Text = "退出";
        State(heading, Color.FromArgb(255, 149, 117), detail.Trim());
    }

    private static string RunningScenario()
    {
        var request = (HttpWebRequest)WebRequest.Create(Home + "health");
        request.Proxy = null;
        request.AllowAutoRedirect = false;
        request.KeepAlive = false;
        request.Timeout = request.ReadWriteTimeout = 700;
        try {
            using (var response = (HttpWebResponse)request.GetResponse())
            using (var reader = new StreamReader(response.GetResponseStream())) {
                if (response.StatusCode == HttpStatusCode.OK && reader.ReadLine() == "open-tomorrow")
                    return response.Headers["X-Game-Scenario"] ?? "";
            }
        }
        catch (WebException) { }
        catch (IOException) { }
        return null;
    }

    private bool OpenBrowser()
    {
        try {
            Process.Start(new ProcessStartInfo(Home) { UseShellExecute = true });
            return true;
        }
        catch (Exception) {
            note.Text = "无法自动打开浏览器，请手动访问 " + Home;
            return false;
        }
    }

    private void OpenSaves()
    {
        try {
            Directory.CreateDirectory(Saves);
            Process.Start(new ProcessStartInfo(Saves) { UseShellExecute = true });
        }
        catch (Exception ex) {
            MessageBox.Show(this, ex.Message, "无法打开存档目录", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private async Task<bool> CheckHost()
    {
        var scenario = await Task.Run((Func<string>)RunningScenario);
        if (IsDisposed || Disposing) return true;
        if (scenario == null) return false;
        if (scenario != Scenario) {
            Failed("其他版本的主机正在运行", "请先在原主机窗口保存并退出，等端口 17835 释放后再启动此版本。原有存档会保留。");
            return true;
        }
        if (verify) { Failed("已有主机在运行", Home); return true; }
        if (OpenBrowser()) Close();
        else {
            open.Enabled = true;
            quit.Text = "关闭窗口";
            status.Text = "已有游戏主机在运行";
        }
        return true;
    }

    private async void StartGame(object sender, EventArgs args)
    {
        try {
            if (await CheckHost()) return;

            string node = Path.Combine(Root, "runtime", "node.exe");
            if (!File.Exists(node) || !File.Exists(Path.Combine(Root, "runtime", "game.mjs")) ||
                !File.Exists(Path.Combine(Root, "dist", "index.html")) ||
                !File.Exists(Path.Combine(Root, "dist", "main.js"))) {
                Failed("运行文件不完整", "请先完整解压游戏，确保启动器与 runtime、dist 文件夹在同一目录。");
                return;
            }
            Directory.CreateDirectory(Saves);
            var settings = new ProcessStartInfo(node, "runtime/game.mjs --managed") {
                WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
            };
            bool ready = false;
            string error;
            int exit;
            using (var child = Process.Start(settings)) {
                host = child;
                var errors = child.StandardError.ReadToEndAsync();
                string line;
                while ((line = await child.StandardOutput.ReadLineAsync()) != null) {
                    if (!ready && !stopping && line == "READY " + Home) {
                        ready = true;
                        if (verify) {
                            // Package checks exercise this same managed host without opening a browser.
                            Console.WriteLine(line);
                            await Task.WhenAny(Task.Run((Func<string>)Console.ReadLine), Task.Delay(45000));
                            Close();
                            continue;
                        }
                        State("联防主机已启动", Gold,
                            "本机地址   " + Home + "\r\n在游戏内点击房间号邀请队友。可最小化此窗口，退出会保存进度并断开所有连接。");
                        open.Enabled = true;
                        OpenBrowser();
                    }
                }
                error = await errors;
                await Task.Run(() => child.WaitForExit());
                exit = child.ExitCode;
                host = null;
            }
            if (stopping && exit == 0) { Environment.ExitCode = 0; Close(); return; }
            // Two simultaneous launches can both complete the first probe before either binds.
            if (!ready && !stopping && await CheckHost()) return;
            if (IsDisposed) return;
            Failed(stopping ? "保存时出现错误" : ready ? "游戏主机已停止" : "无法启动游戏主机",
                String.IsNullOrWhiteSpace(error) ? "请检查存档目录及端口 17835 后重新启动。" : error);
        }
        catch (Exception ex) {
            host = null;
            if (!IsDisposed) Failed("游戏主机出现错误", ex.Message);
        }
    }

    private void StopGame(object sender, FormClosingEventArgs args)
    {
        if (host == null) return;
        args.Cancel = true;
        if (stopping) return;
        stopping = true;
        open.Enabled = folder.Enabled = quit.Enabled = false;
        State("正在保存进度", Gold, "保存完成后，主机会自动关闭。");
        try {
            using (var input = host.StandardInput) input.WriteLine("stop");
        }
        catch (IOException) { }
        catch (InvalidOperationException) { }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing && cover != null) { cover.Dispose(); cover = null; }
        base.Dispose(disposing);
    }
}

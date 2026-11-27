using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

static class Program
{
    // Тонкий запускатор: держит рядом с собой настоящее ядро (Electron) и стартует его
    // с нужными ключами. Нужен из-за песочницы Chromium, которая на части машин валит
    // процесс до появления окна. Сама игра остаётся обычным Electron-приложением.
    [STAThread]
    static void Main(string[] args)
    {
        try
        {
            string dir = AppDomain.CurrentDomain.BaseDirectory;
            string core = Path.Combine(dir, "RubezhHistoria-core.exe");
            if (!File.Exists(core))
            {
                MessageBox.Show("Рядом с запускатором нет файла RubezhHistoria-core.exe.\n\nПохоже, папку игры разобрали по частям: нужны ВСЕ файлы из неё.",
                    "Rubezh Historia", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }
            var psi = new ProcessStartInfo(core);
            psi.Arguments = "--no-sandbox " + string.Join(" ", args);
            psi.WorkingDirectory = dir;
            psi.UseShellExecute = false;
            Process proc = Process.Start(psi);
            // Если игра так и не открылась — показать причину, а не молчать.
            if (proc != null && proc.WaitForExit(5000))
            {
                int code = proc.ExitCode;
                MessageBox.Show("Игра закрылась сразу после запуска.\n\nКод: " + code +
                    "\n\nЧто можно сделать: закрыть окно, проверить, что папка игры целая (рядом должны лежать RubezhHistoria-core.exe, resources, *.dll) и что антивирус не ругается на неё.",
                    "Rubezh Historia", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }
        catch (Exception e)
        {
            MessageBox.Show("Не удалось запустить игру:\n" + e.Message, "Rubezh Historia",
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}

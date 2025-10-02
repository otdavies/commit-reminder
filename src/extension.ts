import * as vscode from 'vscode';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface ThresholdState {
    level: 'low' | 'medium' | 'high' | 'none';
    lines: number;
    color: string;
    icon: string;
}

class CommitReminderExtension {
    private m_statusBarItem: vscode.StatusBarItem;
    private m_currentState: ThresholdState;
    private m_lastThreshold: 'none' | 'low' | 'medium' | 'high' = 'none';
    private m_hasShownHighWarning = false;
    private m_pollingTimer?: NodeJS.Timeout;
    private m_outputChannel: vscode.OutputChannel;

    constructor(context: vscode.ExtensionContext) {
        // Create status bar item with high priority to ensure visibility
        this.m_statusBarItem = vscode.window.createStatusBarItem(
            vscode.StatusBarAlignment.Left,
            100
        );
        this.m_statusBarItem.command = 'commitReminder.generateCommit';
        
        this.m_currentState = {
            level: 'none',
            lines: 0,
            color: '#00FF00',
            icon: '$(check)'
        };

        this.m_outputChannel = vscode.window.createOutputChannel('Commit Reminder');
        
        context.subscriptions.push(this.m_statusBarItem);
        context.subscriptions.push(this.m_outputChannel);
        context.subscriptions.push(
            vscode.commands.registerCommand('commitReminder.generateCommit', 
                () => this.handleStatusBarClick())
        );
    }

    public async activate(): Promise<void> {
        this.updateStatusBar();
        this.m_statusBarItem.show();
        
        await this.startMonitoring();
    }

    public deactivate(): void {
        if (this.m_pollingTimer) {
            clearInterval(this.m_pollingTimer);
        }
    }

    private async startMonitoring(): Promise<void> {
        const config = vscode.workspace.getConfiguration('commitReminder');
        const interval = config.get<number>('pollingInterval', 5000);
        
        // Initial check
        await this.checkGitChanges();
        
        // Set up polling
        this.m_pollingTimer = setInterval(async () => {
            await this.checkGitChanges();
        }, interval);
    }

    private async checkGitChanges(): Promise<void> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            return;
        }

        const rootPath = workspaceFolders[0].uri.fsPath;
        
        try {
            // Get both staged and unstaged changes
            const { stdout: diffStat } = await execAsync(
                'git diff --stat && git diff --cached --stat',
                { cwd: rootPath }
            );
            
            const lines = this.parseGitDiffStat(diffStat);
            const newState = this.determineThresholdState(lines);
            
            if (newState.level !== this.m_currentState.level) {
                await this.onThresholdCrossed(this.m_currentState.level, newState.level);
            }
            
            this.m_currentState = newState;
            this.updateStatusBar();
            
        } catch (error) {
            // Not a git repository or other error - hide status bar
            this.m_statusBarItem.hide();
        }
    }

    private parseGitDiffStat(diffStat: string): number {
        if (!diffStat || diffStat.trim() === '') {
            return 0;
        }

        let totalLines = 0;
        const lines = diffStat.split('\n');
        
        // Parse lines like: " 3 files changed, 120 insertions(+), 45 deletions(-)"
        for (const line of lines) {
            const match = line.match(/(\d+)\s+insertions?\(\+\)/);
            const deletionMatch = line.match(/(\d+)\s+deletions?\(-\)/);
            
            if (match) {
                totalLines += parseInt(match[1], 10);
            }
            if (deletionMatch) {
                totalLines += parseInt(deletionMatch[1], 10);
            }
        }
        
        return totalLines;
    }

    private determineThresholdState(lines: number): ThresholdState {
        const config = vscode.workspace.getConfiguration('commitReminder');
        const lowThreshold = config.get<number>('thresholds.low', 50);
        const mediumThreshold = config.get<number>('thresholds.medium', 200);
        const highThreshold = config.get<number>('thresholds.high', 400);

        if (lines === 0) {
            return {
                level: 'none',
                lines,
                color: '#00FF00',
                icon: '$(check)'
            };
        } else if (lines < lowThreshold) {
            return {
                level: 'none',
                lines,
                color: '#00FF00',
                icon: '$(circle-filled)'
            };
        } else if (lines < mediumThreshold) {
            return {
                level: 'low',
                lines,
                color: '#00FF00',
                icon: '$(circle-filled)'
            };
        } else if (lines < highThreshold) {
            return {
                level: 'medium',
                lines,
                color: '#FFA500',
                icon: '$(circle-filled)'
            };
        } else {
            return {
                level: 'high',
                lines,
                color: '#FF0000',
                icon: '$(circle-filled)'
            };
        }
    }

    private async onThresholdCrossed(oldLevel: string, newLevel: string): Promise<void> {
        const levelOrder = ['none', 'low', 'medium', 'high'];
        const oldIndex = levelOrder.indexOf(oldLevel);
        const newIndex = levelOrder.indexOf(newLevel);
        
        // Only notify when crossing upward
        if (newIndex > oldIndex) {
            await this.playNotificationSound();
            
            // Show popup warning for high threshold
            if (newLevel === 'high' && !this.m_hasShownHighWarning) {
                const config = vscode.workspace.getConfiguration('commitReminder');
                if (config.get<boolean>('showPopupWarning', true)) {
                    this.m_hasShownHighWarning = true;
                    vscode.window.showWarningMessage(
                        `⚠️ You have ${this.m_currentState.lines} lines of changes! Consider committing soon to keep changes manageable.`,
                        'Generate Commit Message'
                    ).then(selection => {
                        if (selection === 'Generate Commit Message') {
                            vscode.commands.executeCommand('commitReminder.generateCommit');
                        }
                    });
                }
            }
        }
        
        this.m_lastThreshold = newLevel as any;
    }

    private async playNotificationSound(): Promise<void> {
        const config = vscode.workspace.getConfiguration('commitReminder');
        if (!config.get<boolean>('soundEnabled', true)) {
            return;
        }
        
        // VSCode doesn't have built-in sound API, so we use system beep
        // This works on Windows, Mac, and Linux
        try {
            if (process.platform === 'win32') {
                await execAsync('powershell -c [console]::beep(800,200)');
            } else {
                // Mac and Linux - use printf with bell character
                await execAsync('printf "\\a"');
            }
        } catch {
            // Silently fail if sound doesn't work
        }
    }

    private updateStatusBar(): void {
        const { level, lines, icon } = this.m_currentState;
        
        // Use emoji for better visibility
        let emoji = '🟢';
        if (level === 'medium') emoji = '🟡';
        if (level === 'high') emoji = '🔴';
        
        this.m_statusBarItem.text = `${emoji} ${lines} lines`;
        this.m_statusBarItem.tooltip = `Click to generate commit message (${lines} lines changed)`;
        
        // Set background color for additional visibility
        if (level === 'high') {
            this.m_statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
        } else if (level === 'medium') {
            this.m_statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
        } else {
            this.m_statusBarItem.backgroundColor = undefined;
        }
    }

    private async handleStatusBarClick(): Promise<void> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }

        const rootPath = workspaceFolders[0].uri.fsPath;
        
        try {
            // Generate commit message
            const message = await this.generateCommitMessage(rootPath);
            
            // Copy to clipboard
            await vscode.env.clipboard.writeText(message);
            
            // Open new terminal
            const terminal = vscode.window.createTerminal('Git Commit');
            terminal.show();
            
            // Navigate to workspace root
            terminal.sendText(`cd "${rootPath}"`);
            
            // Show git status for context
            terminal.sendText('git status');
            
            vscode.window.showInformationMessage(
                `Commit message copied to clipboard: "${message}"`
            );
            
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to generate commit message: ${error}`);
        }
    }

    private async generateCommitMessage(rootPath: string): Promise<string> {
        try {
            // Get list of changed files
            const { stdout: filesChanged } = await execAsync(
                'git diff --name-only && git diff --cached --name-only',
                { cwd: rootPath }
            );
            
            const files = filesChanged.trim().split('\n').filter(f => f);
            const uniqueFiles = [...new Set(files)];
            
            if (uniqueFiles.length === 0) {
                return 'Initial commit';
            }
            
            // Analyze file types and directories
            const extensions = new Set<string>();
            const directories = new Set<string>();
            
            for (const file of uniqueFiles) {
                const parts = file.split('/');
                if (parts.length > 1) {
                    directories.add(parts[0]);
                }
                
                const ext = file.split('.').pop();
                if (ext && ext !== file) {
                    extensions.add(ext);
                }
            }
            
            // Get rough change summary
            const { stdout: diffStat } = await execAsync(
                'git diff --shortstat && git diff --cached --shortstat',
                { cwd: rootPath }
            );
            
            const additions = (diffStat.match(/(\d+) insertion/g) || [])
                .reduce((sum, match) => sum + parseInt(match, 10), 0);
            const deletions = (diffStat.match(/(\d+) deletion/g) || [])
                .reduce((sum, match) => sum + parseInt(match, 10), 0);
            
            // Generate contextual message
            return this.constructCommitMessage(uniqueFiles, extensions, directories, additions, deletions);
            
        } catch (error) {
            return 'Update multiple files';
        }
    }

    private constructCommitMessage(
        files: string[], 
        extensions: Set<string>, 
        directories: Set<string>,
        additions: number,
        deletions: number
    ): string {
        // Single file change
        if (files.length === 1) {
            const fileName = files[0].split('/').pop()?.replace(/\.\w+$/, '') || 'file';
            if (additions > deletions * 2) {
                return `Add ${fileName} implementation`;
            } else if (deletions > additions * 2) {
                return `Remove deprecated ${fileName} code`;
            } else {
                return `Update ${fileName}`;
            }
        }
        
        // Multiple files in same directory
        if (directories.size === 1) {
            const dir = Array.from(directories)[0];
            return `Refactor ${dir} module with ${files.length} file updates`;
        }
        
        // Same file type
        if (extensions.size === 1) {
            const ext = Array.from(extensions)[0];
            const typeMap: Record<string, string> = {
                'ts': 'TypeScript',
                'js': 'JavaScript',
                'py': 'Python',
                'cs': 'C#',
                'rs': 'Rust',
                'css': 'styles',
                'html': 'markup',
                'json': 'configuration',
                'md': 'documentation'
            };
            const type = typeMap[ext] || ext.toUpperCase();
            return `Update ${type} files across ${files.length} modules`;
        }
        
        // General changes
        if (additions > deletions * 2) {
            return `Add features across ${files.length} files`;
        } else if (deletions > additions * 2) {
            return `Refactor and cleanup ${files.length} files`;
        } else {
            return `Update ${files.length} files with improvements`;
        }
    }
}

let extension: CommitReminderExtension | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    extension = new CommitReminderExtension(context);
    await extension.activate();
}

export function deactivate(): void {
    if (extension) {
        extension.deactivate();
    }
}

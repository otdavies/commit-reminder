# Commit Reminder

A VSCode extension that encourages frequent, small commits by monitoring the number of changed lines in your repository and providing visual and audio reminders.

## Features

- **Visual Indicators**: Status bar shows colored icon based on change thresholds:
  - 🟢 Green: < 50 lines changed
  - 🟡 Yellow: 50-200 lines changed  
  - 🔴 Red: > 400 lines changed

- **Audio Notifications**: Gentle ding sound when crossing thresholds (configurable)

- **Smart Warnings**: One-time popup warning when exceeding 400 lines of changes

- **Commit Message Generation**: Click the status bar icon to:
  - Open a new terminal
  - Generate a contextual commit message based on your changes
  - Copy the message to your clipboard

## Installation

### From VSIX file:
1. Build the extension: `npm install && npm run compile`
2. Package it: `vsce package` (requires `npm install -g vsce`)
3. In VSCode: Extensions → ... → Install from VSIX

### For Development:
1. Clone this repository
2. Run `npm install`
3. Press `F5` to open a new VSCode window with the extension loaded

## Configuration

Access settings via: File → Preferences → Settings → Extensions → Commit Reminder

| Setting | Default | Description |
|---------|---------|-------------|
| `commitReminder.thresholds.low` | 50 | Low threshold (green) |
| `commitReminder.thresholds.medium` | 200 | Medium threshold (yellow) |
| `commitReminder.thresholds.high` | 400 | High threshold (red) |
| `commitReminder.pollingInterval` | 5000 | Check interval in milliseconds |
| `commitReminder.soundEnabled` | true | Enable notification sounds |
| `commitReminder.showPopupWarning` | true | Show popup at high threshold |

## Usage

1. The extension activates automatically when VSCode starts
2. Make changes to your code
3. Watch the status bar indicator change color as you exceed thresholds
4. Click the indicator to generate a commit message and open a terminal
5. Use the copied message for your git commit

## Generated Commit Messages

The extension analyzes your changes to generate contextual messages:
- Single file: "Update authentication module"
- Multiple files in same directory: "Refactor components module with 5 file updates"
- Same file type: "Update TypeScript files across 3 modules"
- Mixed changes: "Update 7 files with improvements"

## Requirements

- Git must be installed and accessible from command line
- Your project must be a git repository

## Known Issues

- Sound notifications may not work on all Linux distributions
- Extension only monitors the first workspace folder if multiple are open

## License

MIT

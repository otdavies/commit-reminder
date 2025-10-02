#!/bin/bash

# Build script for Commit Reminder VSCode Extension
# Run this script to build and package the extension

echo -e "\033[36mBuilding Commit Reminder Extension...\033[0m"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo -e "\033[31mError: npm is not installed. Please install Node.js first.\033[0m"
    exit 1
fi

# Install dependencies
echo -e "\n\033[33mInstalling dependencies...\033[0m"
npm install

if [ $? -ne 0 ]; then
    echo -e "\033[31mError: Failed to install dependencies\033[0m"
    exit 1
fi

# Compile TypeScript
echo -e "\n\033[33mCompiling TypeScript...\033[0m"
npm run compile

if [ $? -ne 0 ]; then
    echo -e "\033[31mError: TypeScript compilation failed\033[0m"
    exit 1
fi

# Check if vsce is installed
if ! command -v vsce &> /dev/null; then
    echo -e "\n\033[33mvsce not found. Installing globally...\033[0m"
    npm install -g vsce
fi

# Package the extension
echo -e "\n\033[33mPackaging extension...\033[0m"
vsce package

if [ $? -eq 0 ]; then
    echo -e "\n\033[32mSuccess! Extension packaged as commit-reminder-1.0.0.vsix\033[0m"
    echo -e "\033[36mTo install in VSCode:\033[0m"
    echo -e "\033[37m  1. Open VSCode\033[0m"
    echo -e "\033[37m  2. Go to Extensions (Ctrl+Shift+X)\033[0m"
    echo -e "\033[37m  3. Click ... → Install from VSIX\033[0m"
    echo -e "\033[37m  4. Select commit-reminder-1.0.0.vsix\033[0m"
else
    echo -e "\033[31mError: Failed to package extension\033[0m"
    exit 1
fi

#!/bin/bash
set -e

REPO="prajanova/avm"
VERSION="${AVM_VERSION:-latest}"

echo "Installing avm..."

# Detect OS and architecture
uname_out="$(uname -s)"
case "${uname_out}" in
    Linux*)     os=linux;;
    Darwin*)    os=darwin;;
    *)          os=unknown
esac

case "$(uname -m)" in
    x86_64)     arch=amd64;;
    arm64)      arch=arm64;;
    aarch64)    arch=arm64;;
    *)          arch=unknown
esac

if [ "$os" = "unknown" ] || [ "$arch" = "unknown" ]; then
    echo "Error: Unsupported platform: ${uname_out} $(uname -m)"
    exit 1
fi

# macOS builds are Apple Silicon only.
if [ "$os" = "darwin" ] && [ "$arch" = "amd64" ]; then
    echo "Error: Intel Macs are not supported; avm needs Apple Silicon (arm64)."
    exit 1
fi

echo "Detected: $os/$arch"

# Download and install
binary_name="avm_${os}_${arch}"
if [ -n "${AVM_DOWNLOAD_BASE:-}" ]; then
    # Alternate archive location (a mirror, or file:// for e2e tests).
    base="$AVM_DOWNLOAD_BASE"
elif [ "$VERSION" = "latest" ]; then
    base="https://github.com/${REPO}/releases/latest/download"
else
    base="https://github.com/${REPO}/releases/download/${VERSION}"
fi
url="${base}/${binary_name}.tar.gz"

echo "Downloading $binary_name..."

# Create temp directory
tmpdir=$(mktemp -d)
trap "rm -rf $tmpdir" EXIT

cd "$tmpdir"

download() {
    if command -v curl &> /dev/null; then
        curl -fsSL "$1" -o "$2"
    else
        wget -q "$1" -O "$2"
    fi
}

download "$url" "${binary_name}.tar.gz"

# Verify against the release's checksums.txt before extracting.
if download "${base}/checksums.txt" checksums.txt 2>/dev/null; then
    expected="$(awk -v f="${binary_name}.tar.gz" '$2 == f || $2 == "*" f {print $1}' checksums.txt)"
    if command -v sha256sum &> /dev/null; then
        actual="$(sha256sum "${binary_name}.tar.gz" | awk '{print $1}')"
    else
        actual="$(shasum -a 256 "${binary_name}.tar.gz" | awk '{print $1}')"
    fi
    if [ -z "$expected" ] || [ "$expected" != "$actual" ]; then
        echo "Error: checksum mismatch for ${binary_name}.tar.gz"
        echo "  expected ${expected:-<not listed>}"
        echo "  got      $actual"
        echo "  refusing to install. Report at https://github.com/${REPO}/issues"
        exit 1
    fi
    echo "✓ Verified sha256"
elif [ "${AVM_ALLOW_UNVERIFIED:-}" = "1" ]; then
    echo "Warning: release has no checksums.txt; installing UNVERIFIED (AVM_ALLOW_UNVERIFIED=1)"
else
    echo "Error: release has no checksums.txt, so ${binary_name}.tar.gz can't be verified."
    echo "  Set AVM_ALLOW_UNVERIFIED=1 to install anyway."
    exit 1
fi

tar -xzf "${binary_name}.tar.gz"

# Install binary as avm-bin (shell function will be named 'avm')
INSTALL_PATH=""
extracted_binary="avm-bin"
if [ ! -f "$extracted_binary" ]; then
    echo "Error: archive did not contain avm-bin"
    exit 1
fi

if [ -w "/usr/local/bin" ]; then
    chmod +x "$extracted_binary"
    mv "$extracted_binary" /usr/local/bin/avm-bin
    INSTALL_PATH="/usr/local/bin/avm-bin"
elif sudo -n true 2>/dev/null; then
    chmod +x "$extracted_binary"
    sudo mv "$extracted_binary" /usr/local/bin/avm-bin
    INSTALL_PATH="/usr/local/bin/avm-bin"
else
    mkdir -p "$HOME/.local/bin"
    chmod +x "$extracted_binary"
    mv "$extracted_binary" "$HOME/.local/bin/avm-bin"
    INSTALL_PATH="$HOME/.local/bin/avm-bin"
    NEED_PATH_UPDATE=1
fi

echo "✓ Installed avm-bin to $INSTALL_PATH"

# Detect shell and add setup to config
CURRENT_SHELL=$(basename "${SHELL:-bash}")
SHELL_CONFIGS=()

case "$CURRENT_SHELL" in
    zsh)
        SHELL_CONFIGS+=("$HOME/.zshrc")
        ;;
    bash)
        # bash loads different files depending on OS/context
        if [ -f "$HOME/.bashrc" ]; then
            SHELL_CONFIGS+=("$HOME/.bashrc")
        fi
        if [ "$(uname -s)" = "Darwin" ] && [ -f "$HOME/.bash_profile" ]; then
            SHELL_CONFIGS+=("$HOME/.bash_profile")
        fi
        if [ ${#SHELL_CONFIGS[@]} -eq 0 ]; then
            SHELL_CONFIGS+=("$HOME/.bashrc")
        fi
        ;;
    *)
        [ -f "$HOME/.zshrc" ] && SHELL_CONFIGS+=("$HOME/.zshrc")
        [ -f "$HOME/.bashrc" ] && SHELL_CONFIGS+=("$HOME/.bashrc")
        ;;
esac

SHELL_SETUP_BLOCK='
# avm (Any Version Manager) - BEGIN (do not edit this block)
export PATH="$HOME/.local/bin:$PATH"
if command -v avm-bin >/dev/null 2>&1; then
  eval "$(avm-bin shell-init)"
fi
# avm - END
'

for cfg in "${SHELL_CONFIGS[@]}"; do
    [ -z "$cfg" ] && continue
    
    if [ ! -f "$cfg" ]; then
        touch "$cfg"
    fi

    if ! grep -q "# avm (Any Version Manager) - BEGIN" "$cfg" 2>/dev/null; then
        echo "$SHELL_SETUP_BLOCK" >> "$cfg"
        echo "✓ Added avm setup to $cfg"
    else
        echo "✓ avm setup already present in $cfg"
    fi
done

echo ""
echo "Welcome to avm."
echo ""
echo "To activate avm in your current shell, run:"
for cfg in "${SHELL_CONFIGS[@]}"; do
    [ -n "$cfg" ] && echo "  source $cfg"
done
echo ""
echo "Or simply restart your terminal."
echo ""
echo "Next steps:"
echo "  1. Initialize local config:  avm init"
echo "  2. Add a local alias:        avm alias add start 'npm run dev'"
echo "  3. Add a global alias:       avm alias add -g deploy 'sh ./deploy.sh'"
echo "  4. List aliases:             avm alias list"
echo "  5. Use an alias:             avm start"
echo ""

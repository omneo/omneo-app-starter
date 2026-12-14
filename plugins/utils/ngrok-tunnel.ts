export interface NgrokConfig {
  addr: number;
  region: string;
  authtoken?: string;
}

/**
 * Hosts the Vite dev server accepts requests for, besides localhost and IP addresses (Vite
 * always allows those). A leading dot matches the domain and every subdomain.
 *
 * Vite freezes `server.allowedHosts` when the server is created, before the tunnel exists, so
 * the exact tunnel host can't be listed. ngrok's own domains are the next best thing: any other
 * Host header is still rejected, which is what stops a DNS-rebinding page reaching the dev
 * server. Never set `allowedHosts: true`.
 */
export const NGROK_ALLOWED_HOSTS = [
  '.ngrok-free.app',
  '.ngrok-free.dev',
  '.ngrok.app',
  '.ngrok.dev',
  '.ngrok.io',
];

function isNgrokHost(url: string): boolean {
  const host = new URL(url).hostname;
  return NGROK_ALLOWED_HOSTS.some((suffix) => host === suffix.slice(1) || host.endsWith(suffix));
}

export interface NgrokTunnelResult {
  url: string;
  success: boolean;
  listener?: any;
  error?: string;
}

export async function startNgrokTunnel(port: number): Promise<NgrokTunnelResult> {
  console.log(`\n🌐 Starting ngrok tunnel for localhost:${port}...`);
  
  try {
    // Dynamic import of ngrok (ESM module)
    const ngrok = await import('@ngrok/ngrok');

    // Check for authtoken
    // A tunnel makes the dev server reachable from the internet. Never open one without an
    // ngrok account: the anonymous fallback this used to try is how CVE-2026-140097 style dev
    // server flaws get exposed.
    const authtoken = process.env.NGROK_AUTHTOKEN;
    if (!authtoken) {
      console.log('🚫 NGROK_AUTHTOKEN is not set, so no tunnel was opened.');
      console.log('   The app runs on localhost only. Webhooks and the Clienteling embed need the tunnel.');
      console.log('💡 To open one:');
      console.log('   1. Sign up: https://dashboard.ngrok.com/signup');
      console.log('   2. Get token: https://dashboard.ngrok.com/get-started/your-authtoken');
      console.log('   3. Add NGROK_AUTHTOKEN=your_token to .env, or export it in your shell');
      console.log('   4. Restart the dev server');
      return {
        url: '',
        success: false,
        error: 'NGROK_AUTHTOKEN is not set'
      };
    }

    const tunnelConfig: NgrokConfig = {
      addr: port,
      region: 'au', // Australia region
      authtoken
    };
    console.log('🔐 Using authenticated ngrok session');

    const listener = await ngrok.forward(tunnelConfig);
    const url = listener.url();

    if (!url) {
      throw new Error('Failed to get tunnel URL from ngrok');
    }

    if (!isNgrokHost(url)) {
      console.log(`⚠️  Vite will block ${new URL(url).hostname}: it is not in NGROK_ALLOWED_HOSTS.`);
      console.log('   Add it to NGROK_ALLOWED_HOSTS in plugins/utils/ngrok-tunnel.ts.');
    }

    return {
      url,
      success: true,
      listener
    };

  } catch (error: any) {
    const errorMessage = error.message || error;
    console.log('❌ Failed to start ngrok tunnel:', errorMessage);
    
    if (errorMessage?.includes('ERR_NGROK_4018') || errorMessage?.includes('authentication')) {
      console.log('\n🔐 Authentication required! Here\'s how to fix this:');
      console.log('   1. Sign up: https://dashboard.ngrok.com/signup');
      console.log('   2. Get your authtoken: https://dashboard.ngrok.com/get-started/your-authtoken');
      console.log('   3. Configure it:');
      console.log('      • Via CLI: ngrok config add-authtoken YOUR_TOKEN');
      console.log('      • Via env var: export NGROK_AUTHTOKEN=YOUR_TOKEN');
      console.log('   4. Restart your dev server');
    } else {
      console.log('💡 Tips:');
      console.log('   • Make sure ngrok is installed: npm install --save-dev @ngrok/ngrok');
      console.log('   • For authenticated tunnels, set NGROK_AUTHTOKEN environment variable');
      console.log('   • Free ngrok accounts have rate limits');
    }

    return {
      url: '',
      success: false,
      error: errorMessage
    };
  }
}

export async function closeNgrokTunnel(listener: any): Promise<void> {
  if (listener) {
    try {
      await listener.close();
      console.log('🔌 Ngrok tunnel closed');
    } catch (error) {
      console.log('❌ Error closing ngrok tunnel:', error);
    }
  }
}

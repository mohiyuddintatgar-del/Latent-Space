// Environment variable checker
// Run with: npx tsx scripts/check-env.ts

import * as fs from 'fs';
import * as path from 'path';

interface EnvCheck {
  name: string;
  required: boolean;
  description: string;
  clientSide: boolean;
}

const ENV_VARS: EnvCheck[] = [
  {
    name: 'NEXT_PUBLIC_SUPABASE_URL',
    required: true,
    description: 'Supabase project URL (e.g., https://xyz.supabase.co)',
    clientSide: true,
  },
  {
    name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    required: true,
    description: 'Supabase anonymous/public key (safe for client)',
    clientSide: true,
  },
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    required: true,
    description: 'Supabase service role key (server-only, NEVER expose to client)',
    clientSide: false,
  },
];

function checkEnv() {
  console.log('🔍 Checking environment variables...\n');

  const envPath = path.join(process.cwd(), '.env.local');
  const envExamplePath = path.join(process.cwd(), '.env.example');

  // Check if .env.local exists
  if (!fs.existsSync(envPath)) {
    console.error('❌ .env.local file not found!');
    console.log('📝 Create a .env.local file in the project root with the following variables:\n');

    ENV_VARS.forEach(v => {
      console.log(`${v.name}=your-${v.name.toLowerCase().replace(/_/g, '-')}-here`);
    });

    console.log('\n💡 Get these values from your Supabase project dashboard:');
    console.log('   Settings → API → Project URL and API Keys\n');
    process.exit(1);
  }

  console.log('✅ .env.local file found\n');

  // Load and check each variable
  const envContent = fs.readFileSync(envPath, 'utf-8');
  const errors: string[] = [];
  const warnings: string[] = [];

  ENV_VARS.forEach(envVar => {
    const regex = new RegExp(`^${envVar.name}=(.+)$`, 'm');
    const match = envContent.match(regex);

    if (!match || !match[1] || match[1].trim() === '') {
      if (envVar.required) {
        errors.push(`❌ ${envVar.name} is missing or empty`);
        console.log(`   ${envVar.description}`);
        if (!envVar.clientSide) {
          console.log(`   ⚠️  This is a SERVER-ONLY key - never expose it to the client!`);
        }
      } else {
        warnings.push(`⚠️  ${envVar.name} is missing (optional)`);
      }
    } else {
      const value = match[1].trim();

      // Check for placeholder values
      if (value.includes('your-') || value.includes('placeholder') || value.includes('xxx')) {
        errors.push(`❌ ${envVar.name} contains placeholder value`);
        console.log(`   Current: ${value}`);
        console.log(`   ${envVar.description}`);
      } else {
        // Validate format
        if (envVar.name === 'NEXT_PUBLIC_SUPABASE_URL') {
          if (!value.startsWith('https://') || !value.includes('.supabase.co')) {
            errors.push(`❌ ${envVar.name} should be a Supabase URL (https://xyz.supabase.co)`);
          } else {
            console.log(`✅ ${envVar.name}`);
          }
        } else if (envVar.name.includes('KEY')) {
          if (value.length < 20) {
            errors.push(`❌ ${envVar.name} appears to be invalid (too short)`);
          } else {
            const masked = value.substring(0, 10) + '...' + value.substring(value.length - 5);
            console.log(`✅ ${envVar.name}: ${masked}`);

            if (!envVar.clientSide) {
              console.log(`   ⚠️  SERVER-ONLY - never import in client components!`);
            }
          }
        }
      }
    }
  });

  console.log('');

  if (warnings.length > 0) {
    warnings.forEach(w => console.log(w));
    console.log('');
  }

  if (errors.length > 0) {
    console.error('❌ Environment check failed!\n');
    errors.forEach(e => console.error(e));
    console.log('\n💡 Get your keys from: https://supabase.com/dashboard/project/_/settings/api\n');
    process.exit(1);
  }

  console.log('✅ All required environment variables are set!\n');
  console.log('📋 Next steps:');
  console.log('   1. Run the SQL migration in Supabase SQL Editor');
  console.log('   2. Enable pg_cron extension (optional but recommended)');
  console.log('   3. Run: curl -X POST http://localhost:3000/api/demo-setup');
  console.log('   4. Run: npx tsx scripts/verify-backend.ts\n');
}

checkEnv();

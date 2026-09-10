import AssetDashboard from './asset-dashboard';
import assets from '@/lib/pc-assets.json';

export default function Home() {
  return <AssetDashboard initialAssets={assets} />;
}

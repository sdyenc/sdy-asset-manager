import AssetDashboard from './asset-dashboard';
import assets from '@/lib/pc-assets.json';
import vehicles from '@/lib/vehicle-assets.json';

export default function Home() {
  return <AssetDashboard initialAssets={assets} initialVehicles={vehicles} />;
}

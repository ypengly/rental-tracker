import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, MapPin, DoorOpen } from 'lucide-react';
import * as endpoints from '../api/endpoints';
import type { PropertyDetail } from '../lib/types';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';

export function PropertyDetailPage() {
  const { id } = useParams();
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    endpoints.fetchProperty(Number(id)).then(setProperty).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="text-sm text-ink-500">Loading…</p>;
  if (!property) return <p className="text-sm text-ink-500">Property not found.</p>;

  return (
    <div className="space-y-6">
      <Link to="/properties" className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900">
        <ArrowLeft size={14} /> Back to properties
      </Link>

      <div>
        <h1 className="font-display font-extrabold text-2xl text-ink-900">{property.name}</h1>
        {property.address && (
          <p className="flex items-center gap-1.5 text-sm text-ink-500 mt-1"><MapPin size={14} /> {property.address}</p>
        )}
        {property.description && <p className="text-sm text-ink-700 mt-2 max-w-2xl">{property.description}</p>}
      </div>

      <div>
        <h2 className="font-display font-bold text-ink-900 mb-3 flex items-center gap-2">
          <DoorOpen size={18} /> Rooms ({property.rooms.length})
        </h2>
        {property.rooms.length === 0 ? (
          <Card className="p-8 text-center text-sm text-ink-500">
            No rooms yet. Add rooms from the Rooms page.
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {property.rooms.map((r) => (
              <Card key={r.id} className="p-5">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-display font-bold text-ink-900 text-lg">Room {r.roomNumber}</p>
                    {r.floor && <p className="text-xs text-ink-500">{r.floor}</p>}
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                <p className="text-sm text-ink-700 font-semibold">${r.monthlyRent}/month</p>
                {r.tenant && <p className="text-xs text-ink-500 mt-1">Tenant: {r.tenant.fullName}</p>}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

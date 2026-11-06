import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import TripPlannerForm from '../components/planner/TripPlannerForm';

export default function PlanTripPage() {
  const navigate = useNavigate();

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Header
        title="Plan a Trip"
        subtitle="Specify corridor endpoints, departure timing, and freight weight to generate weather-analyzed routes"
      />
      <main className="flex-1 p-6 md:p-8">
        <TripPlannerForm onComplete={() => navigate('/route-analysis')} />
      </main>
    </div>
  );
}

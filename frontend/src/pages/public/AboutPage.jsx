import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  ShieldCheck,
  Wrench,
  Droplets,
  Store,
  ArrowRight
} from 'lucide-react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';

export default function AboutPage() {
  const { isAuthenticated, user } = useAuth();
  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'gardener' ? '/gardener' : '/customer';

  const pillars = [
    {
      icon: Store,
      title: 'Verified Nursery Marketplace',
      description:
        'Browse real-time plant inventory maintained directly by platform gardeners, with automatic stock verification on every order.'
    },
    {
      icon: Wrench,
      title: 'Gardening Services & Booking',
      description:
        'Discover consultations, garden maintenance, and repotting services offered by registered horticulturists with transparent scheduling.'
    },
    {
      icon: Droplets,
      title: 'Personal Plant Care Tracker',
      description:
        'Organize indoor and outdoor specimens in My Plants, track watering intervals, and stay on top of estimated next watering dates.'
    },
    {
      icon: ShieldCheck,
      title: 'Admin-Verified Gardener Shops',
      description:
        'Every gardener application undergoes document review by platform administrators before opening a shop or managing customer orders.'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12">
      {/* Intro Hero */}
      <section className="rounded-2xl bg-forest-50 dark:bg-night-800 border border-forest-200 dark:border-night-700 p-6 sm:p-10 space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-night-900 border border-forest-200 dark:border-night-600 text-xs font-semibold text-forest-800 dark:text-sage-300">
          <Sprout className="w-3.5 h-3.5" />
          <span>About Florva</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-forest-900 dark:text-gray-100 tracking-tight max-w-3xl">
          Connecting Plant Lovers with Verified Local Horticulturists
        </h1>

        <p className="text-sm sm:text-base text-charcoal-700 dark:text-charcoal-300 max-w-2xl leading-relaxed">
          Florva is a full-stack botanical marketplace and plant-care workspace built with the MERN stack. Customers can shop verified plants, book gardening appointments, and organize daily watering schedules, while independent gardeners manage their own shops, services, and fulfillment analytics.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link to="/products">
            <Button variant="primary" size="md" icon={ArrowRight}>
              Explore Plants
            </Button>
          </Link>
          <Link to="/services">
            <Button variant="outline" size="md" icon={Wrench}>
              Gardening Services
            </Button>
          </Link>
          {isAuthenticated && (
            <Link to={dashboardPath}>
              <Button variant="ghost" size="md">
                Open Dashboard
              </Button>
            </Link>
          )}
        </div>
      </section>

      {/* Core Platform Pillars */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-forest-900 dark:text-gray-100">
            What Florva Offers
          </h2>
          <p className="text-sm text-charcoal-600 dark:text-charcoal-300">
            Four integrated workflows designed for botanical enthusiasts and verified growers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {pillars.map((item) => {
            const IconComp = item.icon;
            return (
              <Card key={item.title} padding="p-6" className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-forest-50 dark:bg-forest-950/70 border border-forest-200 dark:border-forest-800 text-forest-700 dark:text-sage-300 flex items-center justify-center">
                  <IconComp className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
                  {item.title}
                </h3>
                <p className="text-sm text-charcoal-600 dark:text-charcoal-300 leading-relaxed">
                  {item.description}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Account Entry Points */}
      {!isAuthenticated && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card padding="p-6" className="space-y-3 bg-forest-50/70 dark:bg-night-800 border-forest-200 dark:border-night-700">
            <h3 className="text-lg font-bold text-forest-900 dark:text-gray-100">
              Join as a Customer
            </h3>
            <p className="text-xs sm:text-sm text-charcoal-700 dark:text-charcoal-300">
              Create an account to save orders, review delivered plants, book gardening visits, and track watering schedules.
            </p>
            <Link to="/register" className="inline-block">
              <Button variant="primary" size="sm" icon={ArrowRight}>
                Register Account
              </Button>
            </Link>
          </Card>

          <Card padding="p-6" className="space-y-3">
            <h3 className="text-lg font-bold text-forest-900 dark:text-gray-100">
              Apply as a Verified Gardener
            </h3>
            <p className="text-xs sm:text-sm text-charcoal-700 dark:text-charcoal-300">
              Submit your nursery details and verification PDF for administrator approval to sell plants and services on Florva.
            </p>
            <Link to="/gardener/register" className="inline-block">
              <Button variant="outline" size="sm" icon={Wrench}>
                Gardener Application
              </Button>
            </Link>
          </Card>
        </section>
      )}
    </div>
  );
}

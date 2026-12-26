import unittest
from datetime import datetime, timedelta
from types import SimpleNamespace
from uuid import UUID

from app.services.dispatch_service import (
    MAX_BATCH_SIZE,
    MAX_PAIRWISE_DISTANCE_KM,
    build_request_clusters,
    haversine_km,
)


def make_request(identifier: int, latitude: float, longitude: float):
    return SimpleNamespace(
        id=UUID(int=identifier),
        created_at=datetime(2026, 1, 1) + timedelta(seconds=identifier),
        latitude=latitude,
        longitude=longitude,
    )


class DispatchGroupingTests(unittest.TestCase):
    def test_groups_nearby_requests_and_respects_maximum_size(self):
        requests = [
            make_request(index, 12.0000 + index * 0.0001, 77.0000)
            for index in range(1, 8)
        ]

        clusters = build_request_clusters(requests)

        self.assertEqual([len(cluster) for cluster in clusters], [MAX_BATCH_SIZE, 2])
        self.assertTrue(all(len(cluster) <= 5 for cluster in clusters))

    def test_every_pair_must_be_within_two_kilometres(self):
        # A and C are each close to B, but A and C are more than 2 km apart.
        requests = [
            make_request(1, 0.0, 0.0),
            make_request(2, 0.0, 0.010),
            make_request(3, 0.0, 0.020),
        ]

        clusters = build_request_clusters(requests)

        self.assertEqual(len(clusters), 1)
        self.assertEqual(len(clusters[0]), 2)
        for index, first in enumerate(clusters[0]):
            for second in clusters[0][index + 1:]:
                self.assertLessEqual(
                    haversine_km(first.latitude, first.longitude, second.latitude, second.longitude),
                    MAX_PAIRWISE_DISTANCE_KM,
                )

    def test_single_request_is_not_batched(self):
        clusters = build_request_clusters([make_request(1, 12.0, 77.0)])
        self.assertEqual(clusters, [])

    def test_distant_requests_are_not_grouped(self):
        requests = [
            make_request(1, 12.0, 77.0),
            make_request(2, 12.1, 77.1),
        ]
        self.assertEqual(build_request_clusters(requests), [])

    def test_rejects_configuration_above_product_limits(self):
        with self.assertRaises(ValueError):
            build_request_clusters([], max_batch_size=6)
        with self.assertRaises(ValueError):
            build_request_clusters([], max_distance_km=2.1)


if __name__ == "__main__":
    unittest.main()

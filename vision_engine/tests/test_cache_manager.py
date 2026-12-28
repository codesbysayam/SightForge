from vision_engine.cache.cache_manager import DiskCache


def test_disk_cache_round_trips_json_compatible_values(tmp_path) -> None:
    cache = DiskCache(str(tmp_path))
    expected = {"detections": [{"class_id": 0, "confidence": 0.95}], "frame": 12}

    cache.set("frame:12", expected, ttl_seconds=60)

    assert cache.get("frame:12") == expected


def test_disk_cache_skips_values_that_cannot_be_safely_json_encoded(tmp_path) -> None:
    cache = DiskCache(str(tmp_path))

    cache.set("opaque-object", object(), ttl_seconds=60)

    assert cache.get("opaque-object") is None


def test_disk_cache_uses_sha256_key_names(tmp_path) -> None:
    import hashlib

    cache = DiskCache(str(tmp_path))
    expected_name = hashlib.sha256(b"stable-key").hexdigest() + ".cache"

    assert cache._get_file_path("stable-key").endswith(expected_name)

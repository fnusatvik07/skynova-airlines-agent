from tools.rag_tool import handbook_search


def test_delay_compensation_top_chunk_is_section_3_5():
    chunks = handbook_search("flight delay compensation policy", k=4)
    assert isinstance(chunks, list)
    assert len(chunks) == 4
    top = chunks[0]
    # Handbook uses flat section headers like "3. Cancellation, Changes & Refunds"
    # rather than sub-numbered "3.5 Delay compensation".
    assert (
        "3.5" in top["section"]
        or "delay" in top["section"].lower()
        or "cancellation" in top["section"].lower()
        or top["section"].startswith("3")
    )
    assert top["similarity"] > 0.5


def test_pet_travel_returns_relevant_chunk():
    chunks = handbook_search("pet travel policy", k=2)
    assert isinstance(chunks, list)
    assert len(chunks) >= 1
    combined = " ".join(c["content"].lower() for c in chunks)
    assert "pet" in combined

# News

A RSS feed aggregator with a simple recommendation system. This is mostly an experiment.

## What it does

The app fetches articles from RSS feeds and serves them through a web interface. It tracks which articles you click on and uses that data to recommend articles you might be interested in.

## Recommendation System

The system converts each article into an embedding. When you click articles, those embeddings get mixed into your personal user profile. New articles are then scored by how similar they are to your profile, and the most similar ones appear first.

The profile gradually forgets old interests (via exponential decay) so recommendations stay fresh based on recent activity.

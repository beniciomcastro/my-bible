# My Bible

My Bible is a modern web-based Bible reader designed to provide a clean, fast, and distraction-free study experience.

The project combines Bible reading, full-text search, Strong's Dictionary integration, and biblical cross references in a lightweight application built with vanilla JavaScript, Node.js, and Docker.

## Features

- Complete Bible reader
- Full-text search
- Strong's Dictionary integration
- Clickable lexical entries
- Biblical cross references
- Contextual popups
- Responsive interface
- Dark theme
- Local JSON data
- Docker support

## Reading Experience

The application was designed to keep the reading flow simple and intuitive.

Users can:

- Navigate between books and chapters
- Search for words and passages
- Click on Strong entries directly from the text
- Open biblical references without losing context
- Continue reading with minimal interface distraction

## Strong's Dictionary

My Bible integrates the Open Scriptures Strong's Dictionary.

Each lexical entry provides:

- Original Hebrew or Greek word
- Transliteration
- Lexical meaning
- Related Strong numbers
- Biblical references

The interface presents lexical information in a simplified format intended to make biblical language studies more accessible.

## Technology Stack

Frontend

- HTML5
- CSS3
- JavaScript

Backend

- Node.js
- Express

Infrastructure

- Docker
- Docker Compose

## Project Structure

```text
backend/
frontend/
data/
docker-compose.yml
README.md
```

## Running the Project

Clone the repository:

```bash
git clone https://github.com/YOUR_USERNAME/my-bible.git
cd my-bible
```

Build and start:

```bash
docker compose up --build
```

Open:

```
http://localhost:8080
```

## Data Sources

- Open Scriptures Strong's Dictionary
- Bible JSON data included in the project

## Roadmap

Planned improvements include:

- Additional Bible translations
- Improved lexical explanations
- Advanced search filters
- User notes
- Bookmarks
- Reading plans
- Parallel Bible view
- Morphological information
- Original language tools

## Contributing

Contributions, suggestions, and bug reports are welcome.

Please open an Issue or submit a Pull Request.

## License

This project is distributed under the MIT License.

Biblical texts and lexical resources remain subject to their respective licenses.

## Acknowledgements

This project uses lexical resources provided by the Open Scriptures community.

https://github.com/openscriptures

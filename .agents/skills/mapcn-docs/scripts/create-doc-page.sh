#!/bin/bash

# Create a new documentation page
# Usage: ./create-doc-page.sh <page-name> "<Page Title>" "<Page Description>"

PAGE_NAME=$1
PAGE_TITLE=$2
PAGE_DESC=$3

if [ -z "$PAGE_NAME" ] || [ -z "$PAGE_TITLE" ]; then
  echo "Usage: ./create-doc-page.sh <page-name> \"<Page Title>\" \"<Page Description>\""
  echo "Example: ./create-doc-page.sh buttons \"Buttons\" \"Interactive button components with various styles.\""
  exit 1
fi

PAGE_NAME_PASCAL="$(printf '%s' "${PAGE_NAME:0:1}" | tr '[:lower:]' '[:upper:]')${PAGE_NAME:1}"

# Create page directory
mkdir -p "src/app/docs/${PAGE_NAME}"

# Create page file
cat > "src/app/docs/${PAGE_NAME}/page.tsx" << EOF
import { Metadata } from "next";
import {
  DocsLayout,
  DocsSection,
  DocsNote,
  DocsPropTable,
} from "../_components/docs";
import { ComponentPreview } from "../_components/component-preview";
import { getExampleSource } from "@/lib/get-example-source";
// Import your example component:
// import { ${PAGE_NAME_PASCAL}Example } from "../_components/examples/${PAGE_NAME}-example";

export const metadata: Metadata = {
  title: "${PAGE_TITLE}",
};

export default function ${PAGE_NAME_PASCAL}Page() {
  // Uncomment when example file is created:
  // const exampleSource = getExampleSource("${PAGE_NAME}-example.tsx");

  return (
    <DocsLayout
      title="${PAGE_TITLE}"
      description="${PAGE_DESC:-Documentation for ${PAGE_TITLE}.}"
      prev={{ title: "Previous Page", href: "/docs" }}
      next={{ title: "Next Page", href: "/docs" }}
      toc={[
        { title: "Overview", slug: "overview" },
        { title: "Usage", slug: "usage" },
        { title: "API Reference", slug: "api-reference" },
      ]}
    >
      <DocsSection>
        <p>
          Introduction paragraph describing what this component does.
        </p>
      </DocsSection>

      <DocsSection title="Overview">
        <p>
          Detailed overview of the component features.
        </p>
        <DocsNote>
          <strong>Note:</strong> Important information about this component.
        </DocsNote>
      </DocsSection>

      <DocsSection title="Usage">
        <p>
          Example usage of the component.
        </p>
        {/* Uncomment when example is ready:
        <ComponentPreview code={exampleSource}>
          <${PAGE_NAME_PASCAL}Example />
        </ComponentPreview>
        */}
      </DocsSection>

      <DocsSection title="API Reference">
        <DocsPropTable
          props={[
            {
              name: "exampleProp",
              type: "string",
              default: "undefined",
              description: "Description of this prop",
            },
          ]}
        />
      </DocsSection>
    </DocsLayout>
  );
}
EOF

echo "Created: src/app/docs/${PAGE_NAME}/page.tsx"

# Create example file template
cat > "src/app/docs/_components/examples/${PAGE_NAME}-example.tsx" << EOF
// Uncomment "use client" if using hooks/state:
// "use client";

// import { useState } from "react";
// import { YourComponent } from "@/registry/your-component";

export function ${PAGE_NAME_PASCAL}Example() {
  return (
    <div className="h-[400px] w-full flex items-center justify-center">
      <p>Example component goes here</p>
    </div>
  );
}
EOF

echo "Created: src/app/docs/_components/examples/${PAGE_NAME}-example.tsx"
echo ""
echo "Next steps:"
echo "1. Update the example component in _components/examples/${PAGE_NAME}-example.tsx"
echo "2. Uncomment the import and ComponentPreview in ${PAGE_NAME}/page.tsx"
echo "3. Add the page to src/lib/docs-navigation.ts"
echo "4. Update prev/next links on adjacent pages"
